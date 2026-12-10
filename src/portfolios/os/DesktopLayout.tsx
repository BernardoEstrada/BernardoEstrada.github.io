import { useState, useCallback, useEffect, useLayoutEffect, useRef, lazy, Suspense } from "react";
import type { MouseEvent, TouchEvent, CSSProperties } from "react";
import { resume, getEnrichedSkills } from "@portfolios/data/resume";
import DesktopWindowFrame, { MIN_HEIGHT, MIN_WIDTH, OsTheme, ResizeSide } from "./DesktopWindow";
import { useIsMobile, useThemeColor } from "@hooks";
import { isEmbedded, postToParent } from "../embed";
import headshot from "@assets/headshot.jpg";
// Win95: Chicago95 (see assets/icons/os/win/CREDITS.md); Mac Classic: pixelarticons (see assets/icons/os/mac/CREDITS.md)
import winProfileIcon from "@assets/icons/os/win/profile.png";
import winSkillsIcon from "@assets/icons/os/win/skills.png";
import winExperienceIcon from "@assets/icons/os/win/experience.png";
import winContactIcon from "@assets/icons/os/win/contact.png";
import winHeadshotIcon from "@assets/icons/os/win/headshot.png";
import winThemeIcon from "@assets/icons/os/win/theme.png";
import macProfileIcon from "@assets/icons/os/mac/profile.svg";
import macSkillsIcon from "@assets/icons/os/mac/skills.svg";
import macExperienceIcon from "@assets/icons/os/mac/experience.svg";
import macContactIcon from "@assets/icons/os/mac/contact.svg";
import macHeadshotIcon from "@assets/icons/os/mac/headshot.svg";
import macThemeIcon from "@assets/icons/os/mac/theme.svg";
import React from "react";

const LazyProfile = lazy(() => import("./windowContent/Profile"));
const LazySkills = lazy(() => import("./windowContent/Skills"));
const LazyExperience = lazy(() => import("./windowContent/Experience"));
const LazyContact = lazy(() => import("./windowContent/Contact"));

export type WindowId = "profile" | "skills" | "experience" | "contact" | "headshot";

const MOBILE_BREAKPOINT = 768;
const TITLE_BAR_HEIGHT = 44;

// Auto layout (see computeAutoLayout). Runs until the user drags or resizes a window.
const LAYOUT_PADDING = 12;
const LAYOUT_GAP = 10;
/** Room for the hard drop shadow on the right/bottom of each frame. */
const FRAME_SHADOW = 6;
/** Windows whose content area sizes to its content while auto layout is on (everything visible). */
const FIT_CONTENT_WINDOWS: WindowId[] = ["profile", "contact"];
/** Share of the contact/headshot row given to contact. */
const CONTACT_ROW_SHARE = 0.68;
/** Two columns (profile/contact/headshot | skills/experience) when the window area is at least this wide. */
const TWO_COLUMN_MIN_WIDTH = 900;
const SINGLE_COLUMN_MAX_WIDTH = 640;
const LEFT_COLUMN_MAX_WIDTH = 680;
/** Desktop: skills sits alone in a narrower right column. */
const SKILLS_COLUMN_MAX_WIDTH = 440;
/** Fallbacks for title bar + borders before a window has been measured. */
const DEFAULT_FRAME_CHROME = TITLE_BAR_HEIGHT + 7;
const DEFAULT_CASCADE_OFFSET = TITLE_BAR_HEIGHT + 3;
/** Single column (mobile/tablet): horizontal cascade step between skills (left) and experience (right). */
const MOBILE_CASCADE_X = 16;
const TABLET_CASCADE_X = 24;
/** Experience size relative to its slot: tablet (vs. skills) and desktop (vs. left column below the row). */
const TABLET_EXPERIENCE_SCALE = { width: 0.85, height: 0.55 } as const;
const DESKTOP_EXPERIENCE_SCALE = { width: 0.85, height: 0.75 } as const;
/**
 * Random inset (px) per window so the tiling looks hand-placed. Windows only move inward/shrink,
 * so they stay inside their slot; vertical jitter may exceed LAYOUT_GAP, so windows can overlap slightly.
 */
const JITTER_X = { mobile: 8, tablet: 24, desktop: 36 } as const;
const JITTER_Y = { mobile: 6, tablet: 14, desktop: 18 } as const;

/** Per-window random factors in [0, 1), fixed for the session so re-layouts don't make windows twitch. */
type LayoutJitter = Record<WindowId, { x: number; y: number; w: number }>;
function createLayoutJitter(): LayoutJitter {
  const ids: WindowId[] = ["profile", "contact", "headshot", "skills", "experience"];
  return Object.fromEntries(
    ids.map((id) => [id, { x: Math.random(), y: Math.random(), w: Math.random() }]),
  ) as LayoutJitter;
}

const OS_DESKTOP_COLORS: Record<OsTheme, { bg: string; color: string }> = {
  win95: { bg: "#008080", color: "#c0c0c0" },
  macclassic: { bg: "#7f7f7f", color: "#d9d9d9" },
};

/**
 * Clamp window position so it stays within the viewport.
 * Uses only the window frame (title bar + content area); resize handles are ignored
 * so they may extend past the viewport and get clipped when the window is at the edge.
 */
function clampWindowPosition(x: number, y: number, width: number, height: number, isMobile: boolean): [number, number] {
  if (typeof window === "undefined") return [x, y];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const effectiveVh = isMobile && window.visualViewport ? Math.min(vh, window.visualViewport.height) : vh;
  const frameWidth = width;
  const frameHeight = height + TITLE_BAR_HEIGHT - 12;
  const clampedX = Math.max(0, Math.min(x, vw - frameWidth));
  const clampedY = Math.max(0, Math.min(y, effectiveVh - frameHeight));
  return [clampedX, clampedY];
}

function getMobileWindowDimensions() {
  if (typeof window === "undefined") return { width: 340, height: 280, x: 12, y: 12 };
  const padding = 12;
  const width = Math.min(420, window.innerWidth - padding * 2);
  const height = Math.min(320, Math.max(220, window.innerHeight * 0.45));
  return { width, height, x: padding, y: padding };
}

type DesktopIconIcon = Partial<Record<OsTheme, React.ComponentType | React.ReactElement | string>>;

const DESKTOP_ICONS: { id: WindowId | "theme"; label: string; icon?: DesktopIconIcon }[] = [
  { id: "profile", label: "Profile", icon: { win95: winProfileIcon, macclassic: macProfileIcon } },
  { id: "skills", label: "Skills", icon: { win95: winSkillsIcon, macclassic: macSkillsIcon } },
  { id: "experience", label: "Experience", icon: { win95: winExperienceIcon, macclassic: macExperienceIcon } },
  { id: "contact", label: "Contact", icon: { win95: winContactIcon, macclassic: macContactIcon } },
  { id: "headshot", label: "Headshot", icon: { win95: winHeadshotIcon, macclassic: macHeadshotIcon } },
  { id: "theme", label: "Theme", icon: { win95: winThemeIcon, macclassic: macThemeIcon } },
];

interface DesktopWindow {
  id: WindowId;
  title: string;
  x: number;
  y: number;
  z: number;
  isOpen: boolean;
  width: number;
  height: number;
}

function createInitialWindows(
  isMobile = typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT,
): DesktopWindow[] {
  // All windows open. Geometry is a placeholder: computeAutoLayout positions windows once they're measured.
  // z: experience above skills, profile on top (focused).
  const zOrder: WindowId[] = ["skills", "experience", "headshot", "contact", "profile"];
  const baseWindows: Pick<DesktopWindow, "id" | "title">[] = [
    { id: "profile", title: "Bernardo - Profile" },
    { id: "contact", title: "Contact - Links" },
    { id: "headshot", title: "Headshot" },
    { id: "skills", title: "Skills - Map" },
    { id: "experience", title: "Experience - Timeline" },
  ];
  const { width, height, x, y } = isMobile
    ? getMobileWindowDimensions()
    : { width: 460, height: 280, x: 160, y: LAYOUT_PADDING };
  return baseWindows.map((w, index) => ({
    ...w,
    x,
    y: y + index * TITLE_BAR_HEIGHT,
    width,
    height,
    z: zOrder.indexOf(w.id) + 1,
    isOpen: true,
  }));
}

type WindowGeometry = Pick<DesktopWindow, "x" | "y" | "width" | "height">;
type LayoutArea = { left: number; top: number; right: number; bottom: number };

/** Free space for windows: below/next to the desktop icons, minus padding and drop shadow. */
function getLayoutArea(icons: DOMRect | undefined, isMobile: boolean): LayoutArea {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const right = vw - LAYOUT_PADDING - FRAME_SHADOW;
  if (isMobile) {
    // Icons sit at the bottom on mobile
    return { left: LAYOUT_PADDING, top: LAYOUT_PADDING, right, bottom: (icons?.top ?? vh) - LAYOUT_GAP - FRAME_SHADOW };
  }
  // Icons sit top-left on larger screens
  const left = (icons?.right ?? 0) + LAYOUT_GAP * 2;
  return { left, top: LAYOUT_PADDING, right, bottom: vh - LAYOUT_PADDING - FRAME_SHADOW };
}

/**
 * Measure open windows, then tile them inside `area`:
 * - profile: full column width, fits its content
 * - headshot + contact: one row, headshot left; contact wider and fitting its content, headshot matching its height
 * - mobile/tablet (one column): skills + experience cascaded below with the same size, offset by one title bar
 *   and sideways, so whichever is behind still shows a strip that can be tapped to bring it to the front
 * - desktop (two columns): experience fills the left column below the row; skills alone in a narrower right column
 * Each window then gets a small, session-stable random inset so the layout looks natural.
 */
function computeAutoLayout(
  windows: DesktopWindow[],
  area: LayoutArea,
  isMobile: boolean,
  jitter: LayoutJitter,
): Partial<Record<WindowId, WindowGeometry>> {
  const isOpen = (id: WindowId) => windows.some((w) => w.id === id && w.isOpen);
  const frameOf = (id: WindowId) => document.querySelector<HTMLElement>(`[data-desktop-window-id="${id}"]`);
  const regionOf = (frame: HTMLElement | null) => frame?.querySelector<HTMLElement>('[role="region"]') ?? null;

  // Title bar + borders, and the cascade step (top border + title bar), from any rendered window
  let chrome = DEFAULT_FRAME_CHROME;
  let cascadeOffset = DEFAULT_CASCADE_OFFSET;
  const sample = windows.map((w) => (w.isOpen ? frameOf(w.id) : null)).find(Boolean);
  const sampleRegion = regionOf(sample ?? null);
  if (sample && sampleRegion) {
    chrome = sample.offsetHeight - sampleRegion.offsetHeight;
    cascadeOffset = sampleRegion.offsetTop;
  }
  const fitHeight = (id: WindowId) => regionOf(frameOf(id))?.offsetHeight ?? MIN_HEIGHT / 2;

  const layout: Partial<Record<WindowId, WindowGeometry>> = {};
  const areaWidth = area.right - area.left;
  const twoColumns = areaWidth >= TWO_COLUMN_MIN_WIDTH;

  const leftWidth = twoColumns
    ? Math.min(LEFT_COLUMN_MAX_WIDTH, Math.round((areaWidth - LAYOUT_GAP) * 0.6))
    : Math.min(areaWidth, SINGLE_COLUMN_MAX_WIDTH);

  let y = area.top;
  if (isOpen("profile")) {
    const height = fitHeight("profile");
    layout.profile = { x: area.left, y, width: leftWidth, height };
    y += height + chrome + LAYOUT_GAP;
  }

  // Headshot + contact row (headshot on the left, contact wider on the right)
  const contactOpen = isOpen("contact");
  const headshotOpen = isOpen("headshot");
  if (contactOpen || headshotOpen) {
    const both = contactOpen && headshotOpen;
    const contactWidth = both ? Math.round((leftWidth - LAYOUT_GAP) * CONTACT_ROW_SHARE) : leftWidth;
    const headshotWidth = both ? leftWidth - LAYOUT_GAP - contactWidth : leftWidth;
    const rowHeight = contactOpen ? fitHeight("contact") : MIN_HEIGHT;
    if (headshotOpen) layout.headshot = { x: area.left, y, width: headshotWidth, height: rowHeight };
    if (contactOpen) {
      const x = both ? area.left + headshotWidth + LAYOUT_GAP : area.left;
      layout.contact = { x, y, width: contactWidth, height: rowHeight };
    }
    y += rowHeight + chrome + LAYOUT_GAP;
  }

  const fillHeight = (top: number) => Math.max(MIN_HEIGHT / 2, area.bottom - top - chrome);

  if (twoColumns) {
    // Desktop: experience below the row (narrower/shorter than the left column); skills alone in a narrower right column
    if (isOpen("experience")) {
      layout.experience = {
        x: area.left,
        y,
        width: Math.round(leftWidth * DESKTOP_EXPERIENCE_SCALE.width),
        height: Math.round(fillHeight(y) * DESKTOP_EXPERIENCE_SCALE.height),
      };
    }
    if (isOpen("skills")) {
      const x = area.left + leftWidth + LAYOUT_GAP;
      const width = Math.min(SKILLS_COLUMN_MAX_WIDTH, area.right - x);
      layout.skills = { x, y: area.top, width, height: fillHeight(area.top) };
    }
  } else {
    // Mobile/tablet: skills + experience cascade (down and to the right) in the rest of the column
    const stack = (["skills", "experience"] as WindowId[]).filter(isOpen);
    const step = stack.length > 1 ? cascadeOffset : 0;
    const stepX = stack.length > 1 ? (isMobile ? MOBILE_CASCADE_X : TABLET_CASCADE_X) : 0;
    const height = fillHeight(y + step);
    // Tablet: experience is much shorter and a bit narrower than skills; mobile keeps them the same size
    const scale = isMobile || stack.length < 2 ? { width: 1, height: 1 } : TABLET_EXPERIENCE_SCALE;
    stack.forEach((id, i) => {
      const s = id === "experience" ? scale : { width: 1, height: 1 };
      layout[id] = {
        x: area.left + i * stepX,
        y: y + i * step,
        width: Math.round((leftWidth - stepX) * s.width),
        height: Math.round(height * s.height),
      };
    });
  }

  // Random inset within each slot: shift right/down and shrink so the far edges never grow past the slot
  const size = isMobile ? "mobile" : twoColumns ? "desktop" : "tablet";
  for (const [id, g] of Object.entries(layout) as [WindowId, WindowGeometry][]) {
    const j = jitter[id];
    const dx = Math.round(j.x * JITTER_X[size]);
    const dw = Math.round(j.w * JITTER_X[size]);
    const dy = Math.round(j.y * JITTER_Y[size]);
    const fits = FIT_CONTENT_WINDOWS.includes(id); // content-sized: keep height, the shift uses the gap below
    layout[id] = { x: g.x + dx, y: g.y + dy, width: g.width - dx - dw, height: fits ? g.height : g.height - dy };
  }

  return layout;
}

interface DesktopLayoutProps {
  initialOsTheme?: OsTheme;
  onOsChange?: (os: OsTheme) => void;
}

export default function DesktopLayout({ initialOsTheme = "macclassic", onOsChange }: DesktopLayoutProps) {
  const [os, setOs] = useState<OsTheme>(initialOsTheme);
  // Follow the route (/portfolio/os/:os) when it changes without a remount, e.g. from the landing page tabs
  useEffect(() => setOs(initialOsTheme), [initialOsTheme]);
  const isMobile = useIsMobile();

  const skills = getEnrichedSkills();
  const groupedSkills = skills.reduce(
    (acc, skill) => {
      const key = skill.domain;
      if (!acc[key]) acc[key] = [];
      acc[key].push(skill);
      return acc;
    },
    {} as Record<string, ReturnType<typeof getEnrichedSkills>>,
  );

  const getWindowContent = (id: WindowId): React.ReactNode => {
    switch (id) {
      case "profile":
        return (
          <Suspense fallback={null}>
            <LazyProfile resume={resume} />
          </Suspense>
        );
      case "skills":
        return (
          <Suspense fallback={null}>
            <LazySkills resume={resume} groupedSkills={groupedSkills} />
          </Suspense>
        );
      case "experience":
        return (
          <Suspense fallback={null}>
            <LazyExperience resume={resume} />
          </Suspense>
        );
      case "contact":
        return (
          <Suspense fallback={null}>
            <LazyContact resume={resume} />
          </Suspense>
        );
      case "headshot":
        return <img src={headshot} alt="Headshot" className="w-full h-full object-contain" />;
      default:
        return null;
    }
  };

  const [windows, setWindows] = useState<DesktopWindow[]>(() => createInitialWindows());
  const [dragging, setDragging] = useState<{
    id: WindowId;
    offsetX: number;
    offsetY: number;
    touchId?: number;
  } | null>(null);
  const [resizing, setResizing] = useState<{
    sides: [ResizeSide, ResizeSide?];
    id: WindowId;
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
  } | null>(null);

  const iconsRef = useRef<HTMLDivElement>(null);
  /** Auto layout runs until the user drags or resizes a window; re-enabled when crossing the mobile breakpoint. */
  const [autoLayout, setAutoLayout] = useState(true);
  const stopAutoLayout = () => {
    if (autoLayout) setAutoLayout(false);
  };
  const [jitter] = useState(createLayoutJitter);
  const windowsRef = useRef(windows);
  windowsRef.current = windows;

  // Re-enable auto layout when crossing the mobile breakpoint (keeps open state and stacking)
  const prevIsMobile = useRef(isMobile);
  useLayoutEffect(() => {
    if (prevIsMobile.current === isMobile) return;
    prevIsMobile.current = isMobile;
    setAutoLayout(true);
  }, [isMobile]);

  // Measure content/icons and tile windows; re-run when content (lazy chunks) or viewport size changes
  const openSignature = windows
    .filter((w) => w.isOpen)
    .map((w) => w.id)
    .join(",");
  useLayoutEffect(() => {
    if (!autoLayout) return;
    const apply = () => {
      const area = getLayoutArea(iconsRef.current?.getBoundingClientRect(), isMobile);
      const layout = computeAutoLayout(windowsRef.current, area, isMobile, jitter);
      setWindows((prev) => {
        let changed = false;
        const next = prev.map((w) => {
          const g = layout[w.id];
          if (!g || (g.x === w.x && g.y === w.y && g.width === w.width && g.height === w.height)) return w;
          changed = true;
          return { ...w, ...g };
        });
        return changed ? next : prev;
      });
    };
    apply();
    const observer = new ResizeObserver(apply);
    if (iconsRef.current) observer.observe(iconsRef.current);
    for (const id of FIT_CONTENT_WINDOWS) {
      const region = document.querySelector(`[data-desktop-window-id="${id}"] [role="region"]`);
      if (region) observer.observe(region);
    }
    window.addEventListener("resize", apply);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [autoLayout, isMobile, openSignature, jitter]);

  const [maxWindowZ, setMaxWindowZ] = useState(windows.reduce((max, w) => (w.z > max ? w.z : max), 0));

  const bringToFront = (id: WindowId) => {
    setWindows((prev) => {
      const maxZ = prev.reduce((max, w) => (w.z > max ? w.z : max), 0);
      setMaxWindowZ(maxZ + 1);
      return prev.map((w) => (w.id === id ? { ...w, z: maxZ + 1 } : w));
    });
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (resizing) {
      stopAutoLayout();
      const { sides, id, startX, startY, startWidth, startHeight } = resizing;
      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      setWindows((prev) =>
        prev.map((w) => {
          if (w.id !== id) return w;
          const updates: Partial<DesktopWindow> = {};
          if (sides.includes("bottom")) updates.height = Math.max(MIN_HEIGHT, startHeight + deltaY);
          if (sides.includes("right")) updates.width = Math.max(MIN_WIDTH, startWidth + deltaX);
          if (sides.includes("left") && startWidth - deltaX >= MIN_WIDTH) {
            updates.width = startWidth - deltaX;
            updates.x = e.clientX;
          }
          if (sides.includes("top") && startHeight - deltaY >= MIN_HEIGHT) {
            updates.height = startHeight - deltaY;
            updates.y = e.clientY;
          }
          return { ...w, ...updates };
        }),
      );
      return;
    }
    if (dragging) {
      stopAutoLayout();
      const { id, offsetX, offsetY } = dragging;
      let x = e.clientX - offsetX;
      let y = e.clientY - offsetY;
      const win = windows.find((w) => w.id === id);
      if (win) {
        [x, y] = clampWindowPosition(x, y, win.width, win.height, isMobile);
      }
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
    setResizing(null);
  };

  const getTouchClient = useCallback((e: TouchEvent, touchId?: number) => {
    const list = e.touches.length ? e.touches : e.changedTouches;
    const t = touchId != null ? Array.from(list).find((t) => t.identifier === touchId) : list[0];
    return t;
  }, []);

  const handleTouchMove = useCallback(
    (e: TouchEvent<HTMLDivElement>) => {
      if (!dragging || dragging.touchId === undefined) return;
      const t = getTouchClient(e, dragging.touchId);
      if (!t) return;
      stopAutoLayout();
      let x = t.clientX - dragging.offsetX;
      let y = t.clientY - dragging.offsetY;
      setWindows((prev) => {
        const win = prev.find((w) => w.id === dragging.id);
        if (win) {
          [x, y] = clampWindowPosition(x, y, win.width, win.height, isMobile);
        }
        return prev.map((w) => (w.id === dragging.id ? { ...w, x, y } : w));
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stopAutoLayout only reads autoLayout
    [dragging, getTouchClient, isMobile, autoLayout],
  );

  const handleTouchEnd = useCallback(() => {
    setDragging(null);
    setResizing(null);
  }, []);

  // Prevent page scroll while dragging a window on touch devices (non-passive listener required)
  useEffect(() => {
    const touchId = dragging?.touchId;
    if (touchId === undefined) return;
    const onTouchMove = (e: globalThis.TouchEvent) => {
      const isOurDragTouch = Array.from(e.touches).some((t) => t.identifier === touchId);
      if (isOurDragTouch) e.preventDefault();
    };
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => document.removeEventListener("touchmove", onTouchMove);
  }, [dragging?.touchId]);

  // Re-tint iOS Safari toolbars on theme change (when embedded, the landing page does it)
  useThemeColor(isEmbedded() ? undefined : OS_DESKTOP_COLORS[os].bg);
  // Sync :root/body background with desktop color so iOS Safari top/bottom bars match the theme
  useEffect(() => {
    const { bg, color } = OS_DESKTOP_COLORS[os];
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlBg = html.style.backgroundColor;
    const prevHtmlColor = html.style.color;
    const prevBodyBg = body.style.backgroundColor;
    const prevBodyColor = body.style.color;
    html.style.backgroundColor = bg;
    html.style.color = color;
    body.style.backgroundColor = bg;
    body.style.color = color;
    postToParent({ type: "portfolio:background", color: bg });
    return () => {
      html.style.backgroundColor = prevHtmlBg;
      html.style.color = prevHtmlColor;
      body.style.backgroundColor = prevBodyBg;
      body.style.color = prevBodyColor;
    };
  }, [os]);

  const flashIcon = async (id: WindowId | "theme", callback?: () => void) => {
    const timeout = 100;
    const el = document.querySelector<HTMLButtonElement>(`[data-desktop-icon-id="${id}"]`);

    if (el) {
      for (let i = 0; i < 2; i++) {
        el.blur();
        await new Promise((resolve) => setTimeout(resolve, timeout));
        el.focus();
        await new Promise((resolve) => setTimeout(resolve, timeout));
      }
      el.blur();
    }
    callback?.();
  };

  const openWindow = (id: WindowId | "theme") => {
    flashIcon(id, () => {
      if (id === "theme") {
        handleOsChange(os === "macclassic" ? "win95" : "macclassic");
        return;
      }
      bringToFront(id);
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isOpen: true } : w)));
      setTimeout(() => {
        const window = document.querySelector<HTMLDivElement>(`[data-desktop-window-id="${id}"]`);
        window?.focus();
      }, 100);
    });
  };

  const closeWindow = (id: WindowId) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isOpen: false } : w)));
  };

  const desktopBg = os === "win95" ? "bg-[#008080]" : "bg-[#7f7f7f]";

  const ditherPatternStyle: CSSProperties = {
    backgroundImage:
      "linear-gradient(45deg, rgba(0,0,128,0.9) 25%, transparent 25%, transparent 75%, rgba(0,0,128,0.9) 75%), linear-gradient(45deg, rgba(0,0,128,0.9) 25%, transparent 25%, transparent 75%, rgba(0,0,128,0.9) 75%)",
    backgroundPosition: "0 0, 1px 1px",
    backgroundSize: "2px 2px",
    mixBlendMode: "hard-light",
    opacity: 0.9,
  };

  const iconButtonClasses = () => {
    const base =
      "flex flex-col items-center gap-1 max-w-min focus:outline-none px-1 py-0.5 border border-transparent transition-none cursor-pointer";

    return os == "win95" ? `${base}` : `${base} focus:rounded-md focus:bg-[#000080]/60`;
  };

  const iconLabelClasses = () => {
    const base = "px-1 line-clamp-2 transition-none";

    return os === "win95"
      ? `${base} border border-1 bg-black/50 text-base-100 border-transparent group-focus:bg-primary group-focus:border-base-100 group-focus:border-dotted`
      : `${base} bg-black/50 text-base-100 border-black group-focus:bg-base-100 group-focus:text-black`;
  };

  const handleOsChange = (next: OsTheme) => {
    setOs(next);
    onOsChange?.(next);
  };

  return (
    <div
      data-theme={os}
      className={`${isMobile ? "h-[100dvh] overflow-hidden" : "min-h-screen"} ${desktopBg} relative ${
        resizing ? "select-none" : ""
      }`}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      aria-label="Desktop icons"
    >
      <div
        ref={iconsRef}
        className={`absolute text-[10px] sm:text-[11px] text-base-100 ${
          isMobile ? "inset-x-2 bottom-2 flex justify-center" : "left-4 top-4 space-y-4"
        }`}
        style={isMobile ? { marginBottom: "env(safe-area-inset-bottom)" } : undefined}
        role="navigation"
      >
        <div className="grid grid-cols-3 md:grid-cols-2 gap-1.5 sm:gap-2 justify-items-center">
          {DESKTOP_ICONS.map((icon) => {
            const iconDef = icon.icon?.[os];

            let iconElement: React.ReactNode = null;
            let maskStyle: CSSProperties | undefined;
            if (typeof iconDef === "string") {
              // Mac Classic: black pixel icons invert to white when selected, like System 7
              iconElement = (
                <img
                  src={iconDef}
                  alt=""
                  aria-hidden
                  className={`w-full h-full object-contain [image-rendering:pixelated] ${
                    os === "macclassic" ? "group-focus:invert" : ""
                  }`}
                />
              );
              maskStyle = {
                WebkitMaskImage: `url(${iconDef})`,
                maskImage: `url(${iconDef})`,
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "center",
                maskPosition: "center",
                WebkitMaskSize: "cover",
                maskSize: "cover",
              };
            } else if (iconDef && React.isValidElement(iconDef)) {
              iconElement = iconDef;
            } else if (typeof iconDef === "function") {
              const IconComponent = iconDef as React.ComponentType;
              iconElement = <IconComponent />;
            } else {
              iconElement = (
                <div
                  className={`w-full h-full border border-base-300 bg-base-100 flex items-center justify-center ${
                    os === "macclassic" ? "group-focus:shadow-[0_0_0_1px_#FFFFFF]" : ""
                  }`}
                />
              );
            }

            return (
              <button
                key={icon.id}
                type="button"
                aria-label={icon.label}
                data-desktop-icon-id={icon.id}
                onClick={() => isMobile && openWindow(icon.id)}
                onDoubleClick={() => !isMobile && openWindow(icon.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    openWindow(icon.id);
                  }
                }}
                className={`${iconButtonClasses()} min-h-[44px] sm:min-h-0 touch-manipulation group`}
              >
                <div className="relative w-20 h-20 md:w-10 md:h-10 flex items-center justify-center overflow-hidden flex-shrink-0">
                  {iconElement}
                  {os === "win95" ? (
                    <div
                      className="absolute inset-0 w-full h-full pointer-events-none hidden group-focus:block"
                      style={maskStyle ? { ...ditherPatternStyle, ...maskStyle } : ditherPatternStyle}
                    />
                  ) : null}
                </div>
                <span className={iconLabelClasses()}>{icon.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Windows */}
      <div role="main" aria-label="Desktop windows">
        {windows
          .filter((w) => w.isOpen)
          .map((w) => {
            const handleMouseDownTitle = (e: MouseEvent<HTMLDivElement>) => {
              const rect = (e.currentTarget.parentElement as HTMLDivElement).getBoundingClientRect();
              setDragging({
                id: w.id,
                offsetX: e.clientX - rect.left,
                offsetY: e.clientY - rect.top,
              });
              bringToFront(w.id);
            };
            const handleTouchStartTitle = (e: TouchEvent<HTMLDivElement>) => {
              const t = e.touches[0];
              if (!t) return;
              const rect = (e.currentTarget.parentElement as HTMLDivElement).getBoundingClientRect();
              setDragging({
                id: w.id,
                offsetX: t.clientX - rect.left,
                offsetY: t.clientY - rect.top,
                touchId: t.identifier,
              });
              bringToFront(w.id);
            };
            const handleMouseDownWindow = () => bringToFront(w.id);

            return (
              <DesktopWindowFrame
                key={w.id}
                id={w.id}
                os={os}
                title={w.title}
                x={w.x}
                y={w.y}
                z={w.z}
                width={w.width}
                height={w.height}
                isFocused={w.z === maxWindowZ}
                isMobile={isMobile}
                fitContent={autoLayout && FIT_CONTENT_WINDOWS.includes(w.id)}
                onMouseDownTitle={handleMouseDownTitle}
                onTouchStartTitle={handleTouchStartTitle}
                onMouseDownWindow={handleMouseDownWindow}
                onResizeStart={(sides: [ResizeSide, ResizeSide?], e: MouseEvent<HTMLDivElement>) => {
                  e.stopPropagation();
                  setResizing({
                    sides,
                    id: w.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    startWidth: w.width,
                    startHeight: w.height,
                  });
                  bringToFront(w.id);
                }}
                onClose={() => closeWindow(w.id)}
              >
                {getWindowContent(w.id)}
              </DesktopWindowFrame>
            );
          })}
      </div>
    </div>
  );
}
