import { useState, useEffect, lazy, Suspense } from "react";
import { useStaticViewport, useThemeColor, useVisualViewportHeight } from "@hooks";
import { isEmbedded, postToParent } from "../embed";
import { vsdark, monokai, nord, githublight, terminal } from "../../../daisyui-themes.js";

const TerminalLayout = lazy(() => import("./terminal/TerminalLayout"));

const THEMES = ["vsdark", "monokai", "nord", "githublight", "terminal"] as const;
type ThemeId = (typeof THEMES)[number];
/** Theme background (base-100) from the theme definitions; reading computed styles would catch the bg transition mid-way. */
const THEME_BACKGROUND: Record<ThemeId, string> = {
  vsdark: vsdark["base-100"],
  monokai: monokai["base-100"],
  nord: nord["base-100"],
  githublight: githublight["base-100"],
  terminal: terminal["base-100"],
};

export default function EditorPortfolio() {
  useStaticViewport();
  // Size to the visible area so iOS Safari's toolbar/keyboard never covers the command input
  const visibleHeight = useVisualViewportHeight();
  const [theme, setTheme] = useState<ThemeId>("vsdark");

  const applyTheme = (t: ThemeId) => {
    setTheme(t);
    document.documentElement.setAttribute("data-theme", t);
  };

  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", theme);
  }

  // Sync html/body background with the theme so iOS Safari's toolbar area matches, and tell an embedding page
  // Re-tint iOS Safari toolbars on theme change (when embedded, the landing page does it)
  useThemeColor(isEmbedded() ? undefined : THEME_BACKGROUND[theme]);
  useEffect(() => {
    const bg = THEME_BACKGROUND[theme];
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.backgroundColor, body.style.backgroundColor];
    html.style.backgroundColor = bg;
    body.style.backgroundColor = bg;
    postToParent({ type: "portfolio:background", color: bg });
    return () => {
      [html.style.backgroundColor, body.style.backgroundColor] = prev;
    };
  }, [theme]);

  return (
    <>
      <div
        // Not position:fixed: iOS Safari samples fixed edge elements once and never re-tints from them,
        // but it does follow html/body background changes (synced above)
        className="relative flex h-screen h-[100dvh] w-full flex-col overflow-hidden bg-base-100"
        style={visibleHeight ? { height: visibleHeight } : undefined}
      >
        <header className="flex-shrink-0 border-b border-base-300 bg-base-200/95 backdrop-blur font-mono text-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-end gap-3 px-4 py-2">
            <span className="text-base-content/60">Theme:</span>
            <select
              value={theme}
              onChange={(e) => applyTheme(e.target.value as ThemeId)}
              className="select select-bordered select-sm bg-base-100"
            >
              {THEMES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="min-h-0 flex-1">
          <Suspense fallback={null}>
            <TerminalLayout />
          </Suspense>
        </div>
      </div>
    </>
  );
}
