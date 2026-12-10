import { useEffect, useState } from "react";

/**
 * Height (px) of the area actually visible to the user, from `window.visualViewport`.
 * Unlike 100vh/100dvh, this excludes browser UI drawn over the page (e.g. iOS Safari's
 * floating bottom toolbar) and shrinks when the on-screen keyboard opens.
 * Returns undefined when unsupported, so callers can fall back to CSS (h-[100dvh]).
 */
export function useVisualViewportHeight(): number | undefined {
  const [height, setHeight] = useState<number | undefined>(() =>
    typeof window !== "undefined" ? window.visualViewport?.height : undefined,
  );

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      setHeight(vv.height);
      // iOS may scroll the layout viewport when the keyboard opens; keep the page pinned to the top
      if (window.scrollY !== 0) window.scrollTo(0, 0);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("orientationchange", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return height;
}
