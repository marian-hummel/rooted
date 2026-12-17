# 0010 – AI review with free backups, Claude only where it matters

- **Status:** accepted
- **Date:** 17 Dec 2026
- **17 Dec 2026:** Gemini removed (it needs payment data; owner). Free reviewers now: GitHub Models and Groq.

## Context
The AI review (`.github/workflows/review.yml`) used only Claude (Anthropic API, paid). When the
credit ran out or the key was wrong, the review failed and no pull request could be merged
(auto-merge needs a green "AI review"). The owner also wants to spend AI tokens only where it
really matters (issue #193).

## Options
1. Only Claude (as before): best quality, but one point of failure and tokens on every pull request.
2. A chain: Claude first, the next reviewer only when the one before failed technically.
3. Free reviewers on every code pull request, Claude only for security-relevant changes or as a backup.
   OpenAI (ChatGPT Plus) was dropped: Plus does not include API access.

## Decision
Option 3 (owner, 17 Dec 2026: "man könnte auch immer alles 3 reviewen lassen"):
- Documentation only (`docs/`, `*.md`, pictures; never `.github/`, `.claude/`, `CLAUDE.md`): no AI
  review; the check passes as "skipped – docs only". The project rule tests still run.
- Code: GitHub Models (REST API with `curl`, built-in token) and Google Gemini and Groq (free tiers, `curl`,
  secret `GEMINI_API_KEY`), one call each, diff size limited. Each posts one comment ending with
  `VERDICT: PASS` or `VERDICT: BLOCK`.
- Claude only for security-relevant files (sign-in, server actions, Functions, permissions,
  Appwrite settings, GitHub and agent rules, lock files and package lists) or when both free
  reviewers failed. A finished Claude run counts as PASS.
- Green only if at least one reviewer finished and none said BLOCK. All failed: red, a person reviews.
- All reviewers read the same rules: `.github/ai-review-rules.md`.

## Consequences
- Work does not stop when one service has no credit or is down; fewer paid tokens.
- More voices on each code pull request, but free models are weaker and see only the diff (cut off
  when large). Free tiers and their limits can change: each reviewer is optional.
- Privacy: code changes go to Microsoft and Google (USA); Google may use free-tier input to improve
  its products. Acceptable only because the repository and its pull requests are public.
- Decide again if a free tier ends, if the free reviewers block too often for no reason, or if the
  repository becomes private.
