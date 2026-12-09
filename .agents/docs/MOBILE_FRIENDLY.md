# Mobile-friendly patterns

## For AI agents

This file is the **source of truth** for mobile and touch behavior in this repo. Use it when adding or changing UI that should work well on phones and tablets (e.g. portfolios, drag-and-drop, full-screen routes).

- **When to use:** Building or refactoring pages that may be used in a webview or on small screens; adding touch drag; making layouts responsive; preventing unwanted scroll/zoom.
- **What to do:** Use a mobile breakpoint and hook; support touch where needed; respect safe areas and viewport; consider a static viewport for app-like routes.

---

## 1. Breakpoint and hook

- Use a **single breakpoint** (e.g. 768px) and a **useIsMobile()**-style hook that uses `window.matchMedia` so layout and behavior react to resize/orientation.
- Keep the hook in a shared place (e.g. `src/hooks/useIsMobile.ts`) and reuse it instead of ad-hoc width checks.

## 2. Touch and pointer behavior

- **Single-tap to activate** on mobile where desktop uses double-click (e.g. open window on first tap).
- **Touch drag:** Use `touchstart` (store `touchId` from `e.touches[0].identifier`), `touchmove`, and `touchend`; update position in state from touch client coordinates.
- **Prevent page scroll while dragging:** Attach a **non-passive** `touchmove` listener (e.g. on `document`) when a drag is active and call `e.preventDefault()` when the touch is the one used for dragging. Use `{ passive: false }` when adding the listener.
- Prefer **touch-action: none** on the drag handle (e.g. title bar) on mobile so the browser doesn’t treat the gesture as scroll.

## 3. Layout and viewport

- Use **100dvh** (or 100vh) and **overflow: hidden** on the main container when the page should be non-scrollable (e.g. desktop-style layout) so the browser doesn’t zoom out when content is large.
- Use **env(safe-area-inset-*)** for padding/position so UI isn’t hidden by notches or home indicators.
- For routes that must stay fixed in a webview, use the **useStaticViewport()** hook (from `src/hooks/useStaticViewport.ts`): it sets `html`, `body`, and `#root` to `height: 100%`, `overflow: hidden`, `overscroll-behavior: none` while the route is mounted and restores on unmount.

## 4. Touch targets and zoom

- Use **min-height/min-width** of about **44px** for tappable elements (buttons, icon rows) on mobile.
- Add **touch-manipulation** (or `touch-action: manipulation`) to reduce double-tap zoom delay where appropriate.
- Avoid letting **content or windows extend past the visible viewport** in a way that triggers mobile zoom-out; clamp positions or use a fixed-height container when needed.

## 5. Theme and chrome (optional)

- If the page has a distinct background (e.g. OS portfolio desktop color), sync **document.documentElement** and **document.body** background (and optionally color) in a `useEffect` so iOS Safari’s top/bottom chrome matches; restore on unmount.
