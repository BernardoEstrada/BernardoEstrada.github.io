---
description: Size full-screen mobile views to the visible viewport so iOS Safari's toolbar/keyboard never covers bottom UI
globs:
  - src/**/*.tsx
  - src/hooks/**/*.ts
  - index.html
paths:
  - src/**/*.tsx
  - src/hooks/**/*.ts
  - index.html
alwaysApply: false
---

# Visible viewport on iOS (for AI agents)

**For AI agents:** this is the source of truth when a full-screen route has UI pinned to the bottom (command input, dock, icon bar) or when bottom UI is "covered by the Safari search bar" on iPhone. Full guide: **`.agents/docs/MOBILE_FRIENDLY.md`** (section 3).

- **Don't rely on `100vh`/`100dvh`/`h-screen`** for these containers: on iPhone Safari they can extend under the floating bottom toolbar.
- **Do:** `useStaticViewport()` + `useVisualViewportHeight()` (from `@hooks`) and give the container (`relative`, **not** `fixed`) `style={{ height: visibleHeight }}`, keeping `h-screen h-[100dvh]` as the fallback. Reference: `src/portfolios/editor/App.tsx`.
- **Toolbar color follows the theme only via `html`/`body` background:** set both inline whenever the theme changes (see the OS/editor/landing effects). Safari 26+ ignores `theme-color` and samples `position: fixed` elements touching the top/bottom edge only once, so **never put a full-height fixed container or fixed edge strip on these pages**; it freezes the toolbar color.
- Don't add `pb-[env(safe-area-inset-bottom)]` on top of the visual-viewport height (double gap).
- Keep `viewport-fit=cover` in `index.html` so `env(safe-area-inset-*)` works elsewhere (e.g. OS view bottom icons).
- Inputs on mobile must be **≥16px** (`text-base md:text-sm`) to avoid iOS focus zoom.
- Verify in a phone-sized browser that the bottom UI's `getBoundingClientRect().bottom <= visualViewport.height`, then ask the user to confirm on a real iPhone (emulators don't reproduce the toolbar).
