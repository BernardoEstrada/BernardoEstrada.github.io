---
description: After a confirmed successful refactor, add or update a rule so future agents follow the same approach
alwaysApply: true
---

# After a successful refactor: add a rule for future agents

When the **user confirms** that a refactor, rework, or pattern change was successful, create or update project guidance so future AI agents do the same thing.

## What to do (after user confirmation)

1. **Propose** adding or updating a rule (and optionally a doc). Example: *"This refactor is done. Should I add a rule so future agents follow the same pattern? I’d add `.agents/rules/<topic>.md` and optionally `.agents/docs/<TOPIC>.md`."*
2. **After the user agrees**, create or update:
   - **Rule:** `.agents/rules/<topic>.md` (e.g. `code-splitting.md`, `state-patterns.md`).
   - **Doc (if the pattern is detailed):** `.agents/docs/<TOPIC>.md` and have the rule point to it (see `code-splitting.md` → `.agents/docs/CODE_SPLITTING_AND_LAZY_LOADING.md`).

## Rule format

- **File:** `.agents/rules/<name>.md`
- **Frontmatter:** `description`, `alwaysApply: true/false`, and if file-specific: the same **YAML list** under both `globs` (Cursor) and `paths` (Claude Code), e.g. `globs:\n  - src/**/*.ts\npaths:\n  - src/**/*.ts`. Always-on rules: `alwaysApply: true` and no `globs`/`paths`.
- **Content:** Short and actionable (under ~50 lines). If the pattern is long, put the full guide in `.agents/docs/` and use the rule to say "read `.agents/docs/X.md`" plus a 3–5 line summary.
- **For AI agents:** In the rule or doc, add a line like "For AI agents: this is the source of truth when …" so the next agent knows when to use it.

## When to offer

Offer to add a rule when the user says things like: "that works," "looks good," "keep it," "merge it," or explicitly confirms the refactor. Do not add rules without confirmation.

**Full steps and format:** `.agents/docs/ADDING_RULES_AFTER_REFACTOR.md`
