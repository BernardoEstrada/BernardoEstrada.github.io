---
description: Tab order, focus sync, and ARIA for keyboard and screen-reader accessibility
globs:
  - src/**/*.tsx
  - src/**/*.ts
paths:
  - src/**/*.tsx
  - src/**/*.ts
alwaysApply: false
---

# Tab following and ARIA (for AI agents)

**When adding or changing keyboard navigation, focusable widgets, or accessibility**, read:

**`.agents/docs/TAB_FOCUS_AND_ARIA.md`**

That doc is the source of truth. Summary:

- **Sync DOM focus with selection:** When the selected item changes (e.g. via Tab/arrows), focus the corresponding element (use a `data-*` attribute and `useEffect` to call `.focus()`).
- **Tab from last item:** Do not `preventDefault()` on Tab when on the last item so focus moves to the next focusable content.
- **Shift+Tab from first item:** Do not `preventDefault()` so focus moves to the previous element.
- **Skip key handling** when the event target is an input, textarea, or contenteditable.
- Prefer native focusable elements; add **aria-label** (or **aria-labelledby**) for icon-only or custom controls.
