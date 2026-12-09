# Tab following and ARIA labels

## For AI agents

This file is the **source of truth** for keyboard focus (Tab order) and ARIA/semantics in this repo. Use it when building or changing navigable UI (e.g. icon grids, menus, custom controls).

- **When to use:** Adding keyboard navigation (Tab, arrows, Enter); making custom widgets focusable; improving screen-reader announcements.
- **What to do:** Keep DOM focus in sync with selection state; allow Tab to leave the widget on the last item; use ARIA where it helps.

---

## 1. Tab and focus sync

When you have a **selection state** (e.g. selected icon) and **keyboard navigation** (Tab, arrows, Enter):

- **Sync DOM focus with selection:** When the selected item changes, focus the corresponding element (e.g. the selected icon button) so the browser’s Tab order is correct.
- Use a **data attribute** to find the element: e.g. `data-desktop-icon-id={icon.id}` and `document.querySelector(\`[data-desktop-icon-id="${selectedIcon}"]\`)?.focus()` in a `useEffect` that runs when selection changes.
- **Tab from last item:** Do **not** call `preventDefault()` on Tab when the user is on the last item so focus moves to the next focusable content (e.g. buttons, links).
- **Shift+Tab from first item:** Do **not** call `preventDefault()` so focus moves to the previous focusable element.

## 2. Skip when focus is in form controls

In the keydown handler, **ignore** keys when the target is an input, textarea, or contenteditable so typing is not intercepted:

```ts
if (
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable)
) {
  return;
}
```

## 3. ARIA and semantics

- Add **aria-label** or **aria-labelledby** to icon-only or custom controls so screen readers announce them.
- Use **role** only when the native element is not semantic (e.g. `role="button"` on a div if you cannot use `<button>`).
- Prefer **native focusable elements** (`<button>`, `<a>`) so Tab order and focus work without extra code; use `tabIndex={0}` or `tabIndex={-1}` only when necessary.
