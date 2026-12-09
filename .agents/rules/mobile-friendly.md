---
description: Mobile and touch-friendly patterns for layouts, drag, and webview
globs:
  - src/**/*.tsx
  - src/**/*.ts
  - src/**/*.css
paths:
  - src/**/*.tsx
  - src/**/*.ts
  - src/**/*.css
alwaysApply: false
---

# Mobile-friendly (for AI agents)

**When adding or changing UI that should work on phones, tablets, or in a webview**, read:

**`.agents/docs/MOBILE_FRIENDLY.md`**

That doc is the source of truth. Summary:

- Use a **useIsMobile()**-style hook (e.g. 768px breakpoint, `matchMedia`) for layout and behavior.
- **Touch:** Single-tap to activate where desktop uses double-click; use touchstart/touchmove/touchend with `touchId` for drag; use a **non-passive** touchmove listener and `preventDefault()` while dragging to avoid page scroll; consider `touch-action: none` on the drag handle.
- **Viewport:** Use **100dvh** and **overflow: hidden** when the page should be non-scrollable; use **env(safe-area-inset-*)** for notches/home indicator; for app-like routes use **useStaticViewport()** from `src/hooks/useStaticViewport.ts`.
- **Touch targets:** At least ~44px and **touch-manipulation** where appropriate.
- Optionally sync **document** background with the page theme so iOS Safari chrome matches.
