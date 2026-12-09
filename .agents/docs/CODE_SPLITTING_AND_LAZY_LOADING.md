# Code splitting and lazy loading

## For AI agents

This file is the **source of truth** for code-splitting and lazy-loading in this repo. You are likely here because a rule (`.agents/rules/code-splitting.md`) applied while editing routes, portfolios, or the Vite config.

- **When to use:** Adding or changing routes in `App.tsx`; adding windows or content in the OS portfolio; adding commands/output in the editor; adding sections or heavy components in the wip page; changing `vite.config.ts` chunking.
- **What to do:** Follow the patterns below. Use **relative paths** in dynamic `import()` (not `@theme` / `@portfolios`). After changes, run `yarn build` to verify.

---

This doc describes how the app is split into chunks and how to apply the same patterns when adding new features or portfolios.

## Goals

- **Smaller initial load**: Only load the shell (router + React) and the first route’s chunk.
- **On-demand loading**: Load portfolio and feature code when the user visits a route or opens a UI section.
- **Cache-friendly vendor**: React and router are in separate chunks so they can be cached across deploys.

---

## 1. Route-level lazy loading (`src/App.tsx`)

Every route is lazy-loaded so the main bundle stays small.

**Pattern:**

```tsx
import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

const HomePage = lazy(() => import("./HomePage"));
const OsPortfolio = lazy(() => import("./portfolios/os/App"));
const EditorPortfolio = lazy(() => import("./portfolios/editor/App"));
const WipPortfolio = lazy(() => import("./portfolios/wip-page/App"));
const NotFoundPage = lazy(() => import("./NotFoundPage"));

// In JSX: wrap <Routes> in a single <Suspense fallback={null}> and use the lazy components as route elements.
```

**When adding a new route:** Use `lazy(() => import("./path/to/Page"))` and render it inside the existing `<Suspense>` so the new page is a separate chunk.

---

## 2. Vite manual chunks (`vite.config.ts`)

Vendor code is split into three chunks so the browser can cache them separately:

- **react**: `react` + `react-dom`
- **router**: `react-router-dom`
- **vendor**: everything else in `node_modules`

No need to change this unless you want different splitting (e.g. per-package chunks).

---

## 3. OS portfolio (`src/portfolios/os/`)

**DesktopLayout** does not import window content directly. It uses lazy components and a `getWindowContent(id)` helper so each window’s content loads when that window is opened.

**Pattern:**

- At the top of `DesktopLayout.tsx`, define lazy components for each window content:
  ```tsx
  const LazyProfile = lazy(() => import("./windowContent/Profile"));
  const LazySkills = lazy(() => import("./windowContent/Skills"));
  const LazyExperience = lazy(() => import("./windowContent/Experience"));
  const LazyContact = lazy(() => import("./windowContent/Contact"));
  ```
- The `DesktopWindow` type has **no `component` field**; window configs only have layout (id, title, x, y, z, isOpen, width, height).
- A `getWindowContent(id)` function returns the right content for each `WindowId`, wrapping each in `<Suspense fallback={null}>` and passing `resume` / `groupedSkills` as needed.
- When rendering open windows, use `getWindowContent(w.id)` instead of `w.component`.

**When adding a new OS window:** Add a new `WindowId`, a `LazyMyNewContent` lazy import, a case in `getWindowContent`, and a new entry in `createInitialWindows()` (metadata only, no component).

---

## 4. WIP / theme page (`src/portfolios/wip-page/App.tsx`)

Heavy UI is lazy-loaded so the first paint only needs theme state and resume.

**Pattern:**

- Use `lazy(() => import("..."))` for: Themefy, NavBar, Landing, WIPCard, AboutCard, BubbleChart.
- For **Themefy** (from `@theme`), use a **relative path** in the dynamic import so TypeScript resolves it: `import("../../theme/Themefy")` (not `@theme/Themefy`). Then `.then((m) => ({ default: m.default }))` so the default export is used by `lazy`.
- Wrap each lazy component in `<Suspense fallback={null}>`.
- Keep `getThemeColors` and `resume` as static imports so the shell can render Helmet and initial state.

**When adding a new section or component:** Add a lazy import and render it inside its own `<Suspense>`.

---

## 5. Editor portfolio (`src/portfolios/editor/`)

The editor is layered: App → TerminalLayout → TerminalWindow and TerminalOutput. Each layer lazy-loads its children.

**Editor App (`editor/App.tsx`):** `TerminalLayout` is loaded with `lazy(() => import("./terminal/TerminalLayout"))` and rendered inside `<Suspense fallback={null}>`.

**TerminalLayout:** Lazy: CommandSidebar, CommandDrawer, CommandsMenuButton, TerminalWindow. Each wrapped in `<Suspense fallback={null}>`.

**TerminalWindow:** Lazy: TerminalTitleBar, TerminalPrompt, WelcomeOutput, SkillsScriptView. Each usage wrapped in `<Suspense fallback={null}>`.

**TerminalOutput:** All output components are lazy (WelcomeOutput, AboutOutput, ExperienceOutput, SkillsOutput, ContactOutput, HelpOutput, LsOutput, ErrorOutput). Use a helper `wrap(node) => <Suspense fallback={null}>{node}</Suspense>` and return `wrap(<LazyOutput ... />)` per branch.

**When adding a new editor command or output view:** Add the output component under `terminal/text/`, add a lazy import and branch in `TerminalOutput.tsx` that returns `wrap(<LazyX ... />)`.

---

## 6. Gotchas and tips

- **Dynamic imports and path aliases:** TypeScript often doesn’t resolve path aliases (e.g. `@theme`, `@portfolios`) inside `import()` strings. Use **relative paths** for dynamic imports.
- **Default exports and `lazy`:** If the module has a default export, `lazy(() => import("./Module"))` is enough. If you need to re-export it, use `.then((m) => ({ default: m.default }))`.
- **Suspense fallback:** We use `fallback={null}` for a blank state while loading.
- **No component in state for OS windows:** Window state holds only layout metadata; content is derived at render time via `getWindowContent(id)`.

---

## 7. Quick checklist for "do the same for X"

1. **Route:** Add `const X = lazy(() => import("./path/to/X"))` in `App.tsx`, use `<X />` in the route (inside the single `<Suspense>`).
2. **Big sub-views:** Replace `import X from "./X"` with `const X = lazy(() => import("./X"))` and render `<Suspense fallback={null}><X {...props} /></Suspense>`.
3. **Many small pieces:** Use a dispatcher that returns the right lazy component wrapped in Suspense (like `getWindowContent` or the switch in `TerminalOutput`).
4. **Path aliases:** Use relative paths in any `import()` used for lazy loading.
5. Run `yarn build` and confirm new chunks and that the app still runs.
