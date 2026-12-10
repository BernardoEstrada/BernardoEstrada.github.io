import { useEffect } from "react";

/**
 * Keep `<meta name="theme-color">` in sync with `color` (Android Chrome and older iOS Safari tint
 * their toolbars from it). The tag is replaced, not edited, since Safari reacts better to a new tag.
 * iOS Safari 26+ ignores it and tints from the html/body background instead (set it inline when the theme
 * changes) as long as no position:fixed element touches the screen edge.
 *
 * Pass undefined to do nothing (e.g. when embedded in an iframe, where the parent owns the toolbar).
 */
export function useThemeColor(color: string | undefined): void {
  useEffect(() => {
    if (!color) return;
    const previous = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    if (previous) previous.replaceWith(meta);
    else document.head.appendChild(meta);
    return () => {
      if (previous) meta.replaceWith(previous);
      else meta.remove();
    };
  }, [color]);
}
