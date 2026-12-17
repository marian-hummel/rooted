#!/usr/bin/env bash
# rooted – org chart for Christian organizations
# SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
#
# Posts the answer of a free AI reviewer as ONE comment on the pull request and reads its verdict.
# Called by .github/workflows/review.yml:  ai-review-post.sh "<reviewer name>" <answer file>
# Needs GH_TOKEN, REPO and PR in the environment. Only uses the preinstalled `gh`.
# The answer is untrusted text: it is only passed on as a file, never run or pasted into commands.
# Writes "verdict=PASS" or "verdict=BLOCK" to $GITHUB_OUTPUT. Without a clear last line
# "VERDICT: PASS" or "VERDICT: BLOCK" nothing is written: the review counts as not finished.
set -euo pipefail

name="$1"
answer="$2"
if [ ! -s "$answer" ]; then
  echo "$name: failed – empty answer"
  exit 0
fi

# The last line that is not empty (ignoring spaces, "*" and "`" that models like to add).
# Upper case, so "Verdict: Pass" counts too; the colon is optional.
last=$(grep -v '^[[:space:]]*$' "$answer" | tail -n 1 | tr -d '*`_\r' | tr '[:lower:]' '[:upper:]' \
  | sed 's/^[[:space:]]*//; s/[[:space:]]*$//; s/[[:space:]]*:[[:space:]]*/: /; s/^VERDICT[[:space:]]\+/VERDICT: /')
verdict=""
case "$last" in
  "VERDICT: PASS" | "VERDICT: PASS.") verdict="PASS" ;;
  # BLOCK counts even with an explanation after it (safe side); PASS only on its own.
  "VERDICT: BLOCK"*) verdict="BLOCK" ;;
esac

body="$RUNNER_TEMP/ai-review-comment.md"
{
  echo "### AI review by $name"
  echo
  cat "$answer"
  echo
  if [ -z "$verdict" ]; then
    echo "_No clear verdict in the last line – this review does not count._"
  fi
} > "$body"
gh pr comment "$PR" --repo "$REPO" --body-file "$body" > /dev/null

if [ -n "$verdict" ]; then
  echo "$name: completed, VERDICT $verdict"
  echo "verdict=$verdict" >> "$GITHUB_OUTPUT"
else
  echo "$name: failed – no clear VERDICT line in the answer"
fi
