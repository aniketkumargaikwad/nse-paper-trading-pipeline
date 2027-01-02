# Trading tool: project rules

## The AI here is Claude Opus 5.6 (owner, 2 Jan 2027)

- Every AI call in this project uses `claude-opus-5-6` on the owner's Claude plan, through
  `research/brain.py` (`MODEL`). The two research workflows install Claude Code and need the GitHub
  secret `CLAUDE_CODE_OAUTH_TOKEN`.
- The owner's "free OpenRouter models only, nothing on the Claude plan" rule (28 Dec 2026) is for his
  OTHER projects. It does not apply here: do not move this project to free models, and do not remove
  the Claude install or its secret.
- This exception is for this project only. It changes nothing in any other project.
- If the Claude key or allowance is missing, the research day fails and says so. Never fall back to
  another model silently.
