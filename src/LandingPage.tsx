import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { resume } from "@portfolios/data/resume";
import { useStaticViewport, useThemeColor, useVisualViewportHeight } from "@hooks";
import type { OsTheme } from "./portfolios/os/DesktopWindow";
import { postToFrame, readEmbedMessage } from "./portfolios/embed";

/**
 * Landing page at /portfolio: both resume versions on one page, switched with tabs.
 *
 * Each version is embedded with an <iframe> of its own route. The portfolios are built to own the
 * whole browser window (viewport measurements, scroll locking, fixed bottom UI), and an iframe gives
 * them exactly that, sized to the panel. Iframes are mounted on first visit and then kept (hidden),
 * so switching tabs doesn't reset windows/terminal history.
 *
 * Win95 and Mac Classic share one "desktop" iframe: switching between them messages the iframe to
 * change theme (layout kept), and the desktop's own Theme icon messages back so the tab follows.
 * Embedded pages also report their background color, painted on html/body here so iOS Safari's
 * toolbar area matches (see src/portfolios/embed.ts).
 *
 * Uses fixed colors (not DaisyUI theme tokens) because the editor portfolio sets data-theme on <html>.
 */

const VIEWS = [
  { id: "win95", label: "Win95", frame: "desktop", src: "/portfolio/os/win95", title: "Win95 desktop resume" },
  {
    id: "mac",
    label: "Mac Classic",
    frame: "desktop",
    src: "/portfolio/os/macclassic",
    title: "Mac Classic desktop resume",
  },
  { id: "terminal", label: "Terminal", frame: "terminal", src: "/portfolio/editor", title: "Terminal resume" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];
type FrameId = (typeof VIEWS)[number]["frame"];
const FRAMES: FrameId[] = ["desktop", "terminal"];

const VIEW_TO_OS: Partial<Record<ViewId, OsTheme>> = { win95: "win95", mac: "macclassic" };
const OS_TO_VIEW: Record<OsTheme, ViewId> = { win95: "win95", macclassic: "mac" };
/** Shown until the embedded page reports its real background. */
const DEFAULT_BACKGROUND: Record<ViewId, string> = { win95: "#008080", mac: "#7f7f7f", terminal: "#1e1e1e" };

const isViewId = (v: string | null): v is ViewId => VIEWS.some((view) => view.id === v);

export default function LandingPage() {
  useStaticViewport();
  const visibleHeight = useVisualViewportHeight();

  // Selected view lives in the URL (?view=…) so it can be shared/bookmarked
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("view");
  const active: ViewId = isViewId(param) ? param : "win95";
  const activeView = VIEWS.find((v) => v.id === active)!;
  const tabRefs = useRef<Partial<Record<ViewId, HTMLButtonElement | null>>>({});
  const frameRefs = useRef<Partial<Record<FrameId, HTMLIFrameElement | null>>>({});
  // Frame → src it was first mounted with (mount on first visit, never change src after: that would reload it)
  const [mounted, setMounted] = useState<Partial<Record<FrameId, string>>>(() => ({
    [activeView.frame]: activeView.src,
  }));
  const [backgrounds, setBackgrounds] = useState<Partial<Record<FrameId, string>>>({});

  const select = (id: ViewId, focus = false) => {
    const view = VIEWS.find((v) => v.id === id)!;
    setSearchParams({ view: id }, { replace: true });
    if (mounted[view.frame]) {
      const os = VIEW_TO_OS[id];
      if (os) postToFrame(frameRefs.current[view.frame] ?? null, { type: "portfolio:set-os-theme", os });
    } else {
      setMounted((prev) => ({ ...prev, [view.frame]: view.src }));
    }
    if (focus) tabRefs.current[id]?.focus();
  };

  // Messages from the embedded pages: desktop theme switched from inside, background color changes
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const message = readEmbedMessage(event);
      const frame = FRAMES.find((f) => frameRefs.current[f]?.contentWindow === event.source);
      if (!message || !frame) return;
      if (message.type === "portfolio:os-theme-changed") {
        setSearchParams({ view: OS_TO_VIEW[message.os] }, { replace: true });
      } else if (message.type === "portfolio:background") {
        setBackgrounds((prev) => ({ ...prev, [frame]: message.color }));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setSearchParams]);

  // Paint html/body with the active page's background so iOS Safari's toolbar areas match it
  const background = backgrounds[activeView.frame] ?? DEFAULT_BACKGROUND[active];
  // iOS Safari ignores later background changes for its toolbars, but re-tints on theme-color changes
  useThemeColor(background);
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = [html.style.backgroundColor, body.style.backgroundColor];
    html.style.backgroundColor = background;
    body.style.backgroundColor = background;
    return () => {
      [html.style.backgroundColor, body.style.backgroundColor] = prev;
    };
  }, [background]);

  // WAI-ARIA tabs: arrows/Home/End move between tabs; Tab leaves the tab list (not intercepted)
  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = VIEWS.findIndex((v) => v.id === active);
    const keyTo: Record<string, number> = {
      ArrowRight: (index + 1) % VIEWS.length,
      ArrowLeft: (index - 1 + VIEWS.length) % VIEWS.length,
      Home: 0,
      End: VIEWS.length - 1,
    };
    if (!(e.key in keyTo)) return;
    e.preventDefault();
    select(VIEWS[keyTo[e.key]].id, true);
  };

  return (
    <>
      <div
        // Not position:fixed: iOS Safari samples fixed edge elements once and never re-tints from them,
        // but it does follow html/body background changes (synced above), like the OS view
        className="relative flex h-screen h-[100dvh] w-full flex-col text-[#1d1b18]"
        style={{ backgroundColor: background, ...(visibleHeight ? { height: visibleHeight } : {}) }}
      >
        <header className="flex flex-shrink-0 flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#ddd6ca] bg-[#f4f1ea] px-4 py-2.5 sm:px-6">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold leading-tight sm:text-lg">
              {resume.basics.name ?? "Bernardo Estrada"}
            </h1>
            {resume.basics.label && (
              <p className="hidden truncate text-sm text-[#5c564d] sm:block">{resume.basics.label}</p>
            )}
          </div>

          <div className="flex w-full items-center gap-3 sm:w-auto">
            <div
              role="tablist"
              aria-label="Resume version"
              className="flex flex-1 gap-1 rounded-lg bg-[#e9e4da] p-1 text-sm sm:flex-none"
            >
              {VIEWS.map((v) => {
                const selected = v.id === active;
                return (
                  <button
                    key={v.id}
                    ref={(el) => {
                      tabRefs.current[v.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-${v.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${v.frame}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => select(v.id)}
                    onKeyDown={handleTabKeyDown}
                    className={`min-h-[40px] flex-1 touch-manipulation whitespace-nowrap rounded-md px-3 transition-colors sm:min-h-[32px] sm:flex-none ${
                      selected ? "bg-white font-medium shadow-sm" : "text-[#5c564d] hover:text-[#1d1b18]"
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
            <a
              href={activeView.src}
              target="_blank"
              rel="noopener"
              className="whitespace-nowrap text-sm text-[#5c564d] underline-offset-4 hover:text-[#1d1b18] hover:underline"
              aria-label={`Open ${activeView.title} in a new tab`}
            >
              <span className="hidden sm:inline">Full screen </span>↗
            </a>
          </div>
        </header>

        <div className="relative min-h-0 flex-1">
          {FRAMES.filter((f) => mounted[f]).map((f) => {
            const isActive = activeView.frame === f;
            return (
              <div
                key={f}
                role="tabpanel"
                id={`panel-${f}`}
                aria-labelledby={`tab-${isActive ? active : VIEWS.find((v) => v.frame === f)!.id}`}
                hidden={!isActive}
                className="absolute inset-0"
              >
                <iframe
                  ref={(el) => {
                    frameRefs.current[f] = el;
                  }}
                  src={mounted[f]}
                  title={isActive ? activeView.title : f}
                  className="h-full w-full border-0"
                />
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
