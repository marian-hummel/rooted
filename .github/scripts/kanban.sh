#!/usr/bin/env bash
# rooted – org chart for Christian organizations
# SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
#
# Kanban automation. Called by .github/workflows/kanban.yml, release.yml and auto-merge.yml.
# Only uses the preinstalled `gh` and `jq`; no third-party actions.
# Everything that comes from issue or PR text is untrusted: it is only read from the
# environment, never pasted into commands.
#
# Stages (labels "status: …"; closed issue = done):
#   backlog -> triage -> [design] -> ready -> in progress -> in review -> done
# "design": only for features with a user interface. Mockup in Penpot, waits for a human's
# approval (label "design: approved"). Everything else gets "design: not needed".
# Usage: kanban.sh <command> [args]
set -euo pipefail

REPO="${GITHUB_REPOSITORY:?}"
STATUSES=("backlog" "triage" "design" "ready" "in progress" "in review" "blocked" "done")

# --- labels -------------------------------------------------------------------
ensure_labels() {
  local spec name color desc
  for spec in \
    "status: backlog|ededed|Raised, not evaluated yet" \
    "status: triage|c5def5|Being evaluated: relevant? correct? duplicate? in scope?" \
    "status: design|f9d0c4|Mockup in Penpot; waits for the client's approval" \
    "status: ready|0e8a16|To do: evaluated, next in line" \
    "status: in progress|fbca04|Being built" \
    "status: in review|1d76db|Built; quality assurance running (pull request open)" \
    "status: blocked|b60205|Waits for a decision or another issue" \
    "status: done|5319e7|Finished and quality-checked" \
    "priority: urgent|d93f0b|Jumps to the top of the queue (e.g. security hole)" \
    "needs info|d4c5f9|Triage: the author must add details" \
    "design: approved|0e8a16|The client approved the Penpot mockup; build exactly that" \
    "design: not needed|ededed|No mockup needed (bug without new UI, technical, docs)" \
    "triage: rejected|cccccc|Triage: not relevant, not a bug, duplicate or out of scope"; do
    IFS='|' read -r name color desc <<<"$spec"
    gh api -X POST "repos/$REPO/labels" -f name="$name" -f color="$color" -f description="$desc" --silent 2>/dev/null || true
  done
}

# --- one issue: move to a stage ----------------------------------------------------
# set_status <issue> <stage>: removes the other status labels, adds the new one.
set_status() {
  local issue="$1" stage="$2" s
  for s in "${STATUSES[@]}"; do
    [ "$s" = "$stage" ] && continue
    gh api -X DELETE "repos/$REPO/issues/$issue/labels/$(jq -rn --arg l "status: $s" '$l|@uri')" --silent 2>/dev/null || true
  done
  gh api -X POST "repos/$REPO/issues/$issue/labels" -f "labels[]=status: $stage" --silent
  project_sync "$issue" "$stage"
}

has_label() { # has_label <issue> <label>
  gh api "repos/$REPO/issues/$1/labels" --jq '.[].name' | grep -Fxq "$2"
}

# --- optional: mirror the stage into the GitHub Project board ----------------------------
# Needs the secret PROJECT_TOKEN (a token with the "project" scope) and the repository
# variable PROJECT_NUMBER. The board's "Status" field needs the options Backlog, Triage,
# Design, Ready, In progress, In review, Blocked, Done. Without both, this step does nothing.
project_sync() {
  local issue="$1" stage="$2"
  [ -n "${PROJECT_TOKEN:-}" ] && [ -n "${PROJECT_NUMBER:-}" ] || return 0
  (
    export GH_TOKEN="$PROJECT_TOKEN"
    local owner="${GITHUB_REPOSITORY_OWNER}" url pid item fid oid
    url="https://github.com/$REPO/issues/$issue"
    pid=$(gh project view "$PROJECT_NUMBER" --owner "$owner" --format json --jq .id)
    item=$(gh project item-add "$PROJECT_NUMBER" --owner "$owner" --url "$url" --format json --jq .id)
    local fields; fields=$(gh project field-list "$PROJECT_NUMBER" --owner "$owner" --format json)
    fid=$(jq -r '.fields[]|select(.name=="Status")|.id' <<<"$fields")
    oid=$(jq -r --arg n "$stage" '.fields[]|select(.name=="Status")|.options[]|select((.name|ascii_downcase)==$n)|.id' <<<"$fields")
    [ -n "$fid" ] && [ -n "$oid" ] && gh project item-edit --id "$item" --project-id "$pid" --field-id "$fid" --single-select-option-id "$oid" >/dev/null
  ) || echo "::warning::Project board sync failed for #$issue (labels are still correct)."
}

# --- new issue ---------------------------------------------------------------------
# on_issue_opened: puts the issue in triage and runs the cheap, deterministic checks.
on_issue_opened() {
  local n="$ISSUE_NUMBER" title="${ISSUE_TITLE:-}" body="${ISSUE_BODY:-}"
  ensure_labels
  if has_label "$n" "security" || has_label "$n" "priority: urgent"; then
    gh api -X POST "repos/$REPO/issues/$n/labels" -f "labels[]=priority: urgent" --silent
  fi
  set_status "$n" "triage"
  # Too little text: ask for details instead of guessing.
  if [ "${#body}" -lt 80 ]; then
    gh api -X POST "repos/$REPO/issues/$n/labels" -f "labels[]=needs info" --silent
    gh issue comment "$n" --repo "$REPO" --body "Thanks! This issue is very short. Please add: **what** should be different at the end, **why** it matters, and **how we can try it** (acceptance criteria). It stays in triage until then." >/dev/null
  fi
  # Possible duplicates: same words in the title among open issues.
  local dupes
  dupes=$(gh issue list --repo "$REPO" --state open --search "$title in:title" --json number --jq "[.[]|select(.number!=$n)|\"#\"+(.number|tostring)]|join(\", \")" 2>/dev/null || true)
  if [ -n "$dupes" ]; then
    gh issue comment "$n" --repo "$REPO" --body "Possible duplicates (same words in the title): $dupes. Triage will check; please add your details there if it is the same topic." >/dev/null
  fi
}

# --- design approval ---------------------------------------------------------------------
# on_issue_labeled: the approval of a Penpot mockup releases the issue for building.
on_issue_labeled() {
  local n="$ISSUE_NUMBER"
  case "${LABEL_NAME:-}" in
    "design: approved"|"design: not needed")
      if has_label "$n" "status: design" || has_label "$n" "status: triage"; then set_status "$n" "ready"; fi ;;
  esac
}

# --- pull request --------------------------------------------------------------------
# Issue numbers named with closing keywords in the PR text ("Closes #12", "Fixes #3").
linked_issues() {
  printf '%s' "${PR_BODY:-}" | grep -oiE '(close[sd]?|fix(e[sd])?|resolve[sd]?) +#[0-9]+' | grep -oE '[0-9]+' | sort -un || true
}

on_pull_request() { # on_pull_request <opened|ready|draft|merged|closed>
  local ev="$1" issues i
  issues=$(linked_issues)
  if [ -z "$issues" ]; then
    if [ "$ev" = "opened" ]; then
      gh pr comment "$PR_NUMBER" --repo "$REPO" --body "No linked issue found. Rooted works issue-first: please add \`Closes #<number>\` to the description (or open an issue first) so the board and the milestone stay correct." >/dev/null
    fi
    return 0
  fi
  for i in $issues; do
    # Design first: building before the mockup is approved is flagged, not silently accepted.
    if [ "$ev" = "opened" ] && has_label "$i" "status: design" && ! has_label "$i" "design: approved"; then
      gh pr comment "$PR_NUMBER" --repo "$REPO" --body "Issue #$i is still in **design**: its Penpot mockup has not been approved yet (label \`design: approved\`). Please wait for the approval before building (docs/workflow.md, \"Design first\")." >/dev/null
    fi
    case "$ev" in
      draft)  set_status "$i" "in progress" ;;
      opened|ready) set_status "$i" "in review" ;;
      merged) gh issue close "$i" --repo "$REPO" --reason completed >/dev/null 2>&1 || true
              set_status "$i" "done" ;;
      closed) set_status "$i" "in progress" ;; # closed without merge: work is not finished
    esac
  done
}

# --- issue closed ---------------------------------------------------------------------
on_issue_closed() {
  local n="$ISSUE_NUMBER"
  if [ "${ISSUE_STATE_REASON:-}" = "not_planned" ]; then
    gh api -X POST "repos/$REPO/issues/$n/labels" -f "labels[]=triage: rejected" --silent
  else
    set_status "$n" "done"
  fi
}

# --- release: a version milestone with no open issues becomes a release -----------------
# Milestones named like versions ("0.2", "1.0", "1.0.1") are releases; others are ignored.
release_check() { # release_check [milestone-number]  (without argument: all)
  local filter="${1:-}" m
  gh api --paginate "repos/$REPO/milestones?state=all&per_page=100" |
    jq -c '.[]' | while read -r m; do
      local num title open closed
      num=$(jq -r .number <<<"$m"); title=$(jq -r .title <<<"$m")
      open=$(jq -r .open_issues <<<"$m"); closed=$(jq -r .closed_issues <<<"$m")
      [ -n "$filter" ] && [ "$filter" != "$num" ] && continue
      [[ "$title" =~ ^[0-9]+\.[0-9]+(\.[0-9]+)?$ ]] || continue
      [ "$open" = "0" ] && [ "$closed" -gt 0 ] || continue
      local tag="v$title"; [[ "$title" =~ ^[0-9]+\.[0-9]+$ ]] && tag="v$title.0"
      if gh release view "$tag" --repo "$REPO" >/dev/null 2>&1; then
        gh api -X PATCH "repos/$REPO/milestones/$num" -f state=closed --silent
        continue
      fi
      # Release notes: GitHub lists the merged pull requests; the milestone text is the summary.
      local desc; desc=$(jq -r '.description // ""' <<<"$m")
      gh release create "$tag" --repo "$REPO" --target "${RELEASE_TARGET:-main}" \
        --title "Version ${tag#v}" --notes "$desc"$'\n\n'"All $closed issues of milestone $title are done and quality-checked." --generate-notes
      gh api -X PATCH "repos/$REPO/milestones/$num" -f state=closed --silent
      echo "Released $tag"
    done
}

cmd="${1:-}"; shift || true
case "$cmd" in
  ensure-labels) ensure_labels ;;
  issue-opened) on_issue_opened ;;
  issue-closed) on_issue_closed ;;
  issue-labeled) on_issue_labeled ;;
  pr) on_pull_request "$1" ;;
  release-check) release_check "$@" ;;
  *) echo "usage: kanban.sh ensure-labels|issue-opened|issue-closed|issue-labeled|pr <event>|release-check [milestone]" >&2; exit 2 ;;
esac
