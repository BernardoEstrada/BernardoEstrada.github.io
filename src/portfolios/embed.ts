import type { OsTheme } from "./os/DesktopWindow";

/**
 * Messages between the /portfolio landing page (parent) and the portfolios embedded in its iframes.
 * Same-origin only: senders target window.location.origin and receivers check event.origin.
 */
export type EmbedMessage =
  /** Child → parent: the user switched the desktop theme from inside (Theme icon). */
  | { type: "portfolio:os-theme-changed"; os: OsTheme }
  /** Parent → child: switch the desktop theme (tab selected), keeping the window layout. */
  | { type: "portfolio:set-os-theme"; os: OsTheme }
  /** Child → parent: the page background, so the parent can paint behind iOS Safari's toolbars. */
  | { type: "portfolio:background"; color: string };

export function isEmbedded(): boolean {
  return typeof window !== "undefined" && window.parent !== window;
}

export function postToParent(message: EmbedMessage) {
  if (isEmbedded()) window.parent.postMessage(message, window.location.origin);
}

export function postToFrame(frame: HTMLIFrameElement | null, message: EmbedMessage) {
  frame?.contentWindow?.postMessage(message, window.location.origin);
}

/** Parse a same-origin message event into an EmbedMessage (or null for anything else). */
export function readEmbedMessage(event: MessageEvent): EmbedMessage | null {
  if (event.origin !== window.location.origin) return null;
  const data = event.data as Partial<EmbedMessage> | null;
  if (!data || typeof data.type !== "string" || !data.type.startsWith("portfolio:")) return null;
  return data as EmbedMessage;
}
