# Adding rules after a successful refactor

**For AI agents:** When the user confirms a refactor or pattern change was successful (or when the user asks you to "add a rule" manually), use this flow so future agents follow the same approach.

## When to run this

- User says the refactor/change is good (e.g. "that works," "looks good," "keep it"), **or**
- User explicitly asks to add a rule (e.g. "add a rule for this," "document this for future agents").
- Do **not** add or update rules without explicit confirmation unless the user is directly asking you to add a rule.

## Steps

1. **If not already confirmed:** Propose adding a rule (and optional doc). Example: *"Should I add a rule so future agents follow this pattern? I’d add `.agents/rules/<topic>.md` and optionally a doc in `.agents/docs/`."*
2. **After confirmation**, create or update:
   - **Rule:** `.agents/rules/<topic>.md`
   - **Doc (if the pattern is detailed):** `.agents/docs/<TOPIC>.md`, and in the rule point to it (e.g. "Read `.agents/docs/CODE_SPLITTING_AND_LAZY_LOADING.md`").
3. **Rule format:**
   - Frontmatter: `description`, `alwaysApply: true/false`. If the rule is file-specific, set the same YAML list under both `globs` (read by Cursor) and `paths` (read by Claude Code):
     ```yaml
     globs:
       - src/**/*.ts
       - config/*.ts
     paths:
       - src/**/*.ts
       - config/*.ts
     ```
     For an always-on rule, use `alwaysApply: true` and omit `globs`/`paths`.
   - Body: Short and actionable (ideally under ~50 lines). For long guides, put content in `.agents/docs/` and use the rule to reference the doc + a brief summary.
   - Add a "For AI agents" line in the rule or doc (when to use it, that it’s the source of truth).

## Reference

- Existing example: `.agents/rules/code-splitting.md` points to `.agents/docs/CODE_SPLITTING_AND_LAZY_LOADING.md`.
- `.agents/rules/` is symlinked as `.claude/rules` and `.cursor/rules`, so one `.md` file serves both tools. Rule files must use the `.md` extension (Claude Code ignores `.mdc`).
