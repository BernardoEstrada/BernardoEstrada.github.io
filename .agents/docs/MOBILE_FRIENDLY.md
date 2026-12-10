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

- **Full-screen views with UI at the bottom (inputs, docks, icon bars): size the container with `useVisualViewportHeight()`** (from `src/hooks/useVisualViewportHeight.ts`), not 100vh/100dvh. On iPhone Safari, 100vh *and* 100dvh can still extend under the floating bottom toolbar, so bottom UI ends up covered; `visualViewport.height` is the area actually visible and also shrinks when the keyboard opens. Pattern (see `src/portfolios/editor/App.tsx`):

  ```tsx
  useStaticViewport();
  const visibleHeight = useVisualViewportHeight();
  <div
    className="relative flex h-screen h-[100dvh] w-full flex-col overflow-hidden"
    style={visibleHeight ? { height: visibleHeight } : undefined}
  >
  ```

  Keep `h-screen h-[100dvh]` as the CSS fallback. Don't also add `pb-[env(safe-area-inset-bottom)]` on that container (it would double the bottom gap). Don't make it `position: fixed` (see toolbar color below).
- **iOS Safari toolbar color (Safari 26+):** it ignores `<meta name="theme-color">` and tints from the `html`/`body` background, re-tinting when that changes. It also samples `position: fixed` elements touching the top/bottom screen edge, but only once, so a fixed full-height container or fixed edge strip freezes the color. To follow a theme: set `html` and `body` `backgroundColor` inline on theme change (restore on unmount), and keep fixed elements off the screen edges (or unmounted when hidden). Read theme colors from the theme definitions (`daisyui-themes.js`), not `getComputedStyle`: `src/index.css` transitions `background-color` for 0.5s, so computed values lag. Embedded pages (iframes in `/portfolio`) post their background to the parent via `src/portfolios/embed.ts`.
- Otherwise use **100dvh** (or 100vh) and **overflow: hidden** on the main container when the page should be non-scrollable so the browser doesn’t zoom out when content is large.
- Use **env(safe-area-inset-*)** for padding/position so UI isn’t hidden by notches or home indicators. This only works because `index.html` has `viewport-fit=cover` in the viewport meta; keep it.
- For routes that must stay fixed in a webview, use the **useStaticViewport()** hook (from `src/hooks/useStaticViewport.ts`): it sets `html`, `body`, and `#root` to `height: 100%`, `overflow: hidden`, `overscroll-behavior: none` while the route is mounted and restores on unmount.

## 4. Touch targets and zoom

- Use **min-height/min-width** of about **44px** for tappable elements (buttons, icon rows) on mobile.
- Add **touch-manipulation** (or `touch-action: manipulation`) to reduce double-tap zoom delay where appropriate.
- **Text inputs must be at least 16px on mobile** (e.g. `text-base md:text-sm`); iOS Safari zooms the page when focusing an input under 16px, which shifts the layout.
- Avoid letting **content or windows extend past the visible viewport** in a way that triggers mobile zoom-out; clamp positions or use a fixed-height container when needed.

## 5. Theme and chrome (optional)

- If the page has a distinct background (e.g. OS portfolio desktop color), sync **document.documentElement** and **document.body** background (and optionally color) in a `useEffect` so iOS Safari’s top/bottom chrome matches; restore on unmount.
