---
name: add-rule-after-refactor
description: >-
  Manually add or update a rule (and optional AI-agent doc) so future
  agents follow a pattern. Use when the user says "add a rule for this,"
  "document this for future agents," or "create a rule so the next agent does X."
---

# Add rule after refactor (manual trigger)

Use this skill when the **user explicitly asks** to add or update a rule so future AI agents follow the same pattern (e.g. after a refactor they confirmed, or when they say "add a rule for this").

## Steps

1. **Read the full procedure:** `.agents/docs/ADDING_RULES_AFTER_REFACTOR.md`
2. **Identify the pattern** from the current conversation (what change or convention should future agents follow?).
3. **Propose** what you’ll add:
   - **Rule:** `.agents/rules/<topic>.md` (e.g. `state-patterns.md`, `api-conventions.md`)
   - **Doc (if needed):** `.agents/docs/<TOPIC>.md` for long or detailed guidance
4. **After user confirms**, create or update:
   - The rule file with correct frontmatter (`description`, `alwaysApply`, and for file-scoped rules the same YAML list under both `globs` and `paths`) and short body (or pointer to `.agents/docs/<TOPIC>.md`).
   - If the pattern is detailed, create `.agents/docs/<TOPIC>.md` and add a "For AI agents" line at the top (when to use it, that it’s the source of truth).
5. **Reference:** Use `.agents/rules/code-splitting.md` and `.agents/docs/CODE_SPLITTING_AND_LAZY_LOADING.md` as the format example.

## Rule format reminder

- **Path:** `.agents/rules/<name>.md`
- **Frontmatter:** `description`, `alwaysApply: true/false`, and if file-specific:
  ```yaml
  globs:          # Cursor
    - src/**/*.ts
    - path/to/files*
  paths:          # Claude Code
    - src/**/*.ts
    - path/to/files*
  ```
  Always-on rule: `alwaysApply: true`, no `globs`/`paths`.
- **Body:** Under ~50 lines; for long content, put it in `.agents/docs/` and reference it in the rule.

Do not create or change rules without the user’s confirmation (unless they have already asked you to "add a rule" in this message).
