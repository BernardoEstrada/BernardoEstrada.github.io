---
description: Code splitting and lazy-loading patterns for routes and portfolios
globs:
  - src/App.tsx
  - src/HomePage.tsx
  - vite.config.ts
  - src/portfolios/**/*.tsx
  - src/portfolios/**/*.ts
paths:
  - src/App.tsx
  - src/HomePage.tsx
  - vite.config.ts
  - src/portfolios/**/*.tsx
  - src/portfolios/**/*.ts
alwaysApply: false
---

# Code splitting and lazy loading (for AI agents)

**Before changing routes, adding portfolio/editor UI, or touching the Vite build**, read the full guide:

**`.agents/docs/CODE_SPLITTING_AND_LAZY_LOADING.md`**

That doc is the source of truth. Summary:

- **New route:** In `src/App.tsx`, add `const X = lazy(() => import("./path/to/X"))` and use `<X />` in `<Routes>` (already inside the single `<Suspense>`).
- **New OS window:** In `DesktopLayout.tsx`, add a lazy import, a case in `getWindowContent(id)`, and window metadata in `createInitialWindows()` (no `component` in state).
- **New editor command/output:** In `TerminalOutput.tsx`, add a lazy import and a branch that returns `wrap(<LazyOutput ... />)`.
- **New heavy component in wip/editor:** Use `lazy(() => import("./Path"))` and render inside `<Suspense fallback={null}>`.
- **Dynamic imports:** Use **relative paths** in `import()` (e.g. `../../theme/Themefy`), not path aliases like `@theme`, so TypeScript and Vite resolve correctly.

After edits, run `yarn build` to confirm new chunks and no regressions.
