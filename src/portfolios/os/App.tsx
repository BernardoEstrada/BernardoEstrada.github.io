import { useEffect } from "react";
import { useStaticViewport } from "@hooks";
import DesktopLayout from "./DesktopLayout";
import { useNavigate, useParams } from "react-router-dom";
import type { OsTheme } from "./DesktopWindow";
import { postToParent, readEmbedMessage } from "../embed";

type OsParam = OsTheme | undefined;
const DEFAULT_OS = "win95";

export default function OsPortfolio() {
  useStaticViewport();
  const { os } = useParams<{ os?: OsParam }>();
  const navigate = useNavigate();

  // Rewrite bare /portfolio/os to /portfolio/os/default
  useEffect(() => {
    if (!os) {
      navigate(`/portfolio/os/${DEFAULT_OS}`, { replace: true });
    }
  }, [os, navigate]);

  // Treat "default" (or any unknown value) as the default theme
  const initialOs: OsTheme = os === "macclassic" ? "macclassic" : DEFAULT_OS;

  const handleOsChange = (next: OsTheme) => {
    navigate(`/portfolio/os/${next}`, { replace: true });
    postToParent({ type: "portfolio:os-theme-changed", os: next });
  };

  // Embedded in the landing page: its Win95/Mac tabs switch the theme here (route change keeps the layout)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const message = readEmbedMessage(event);
      if (message?.type === "portfolio:set-os-theme") navigate(`/portfolio/os/${message.os}`, { replace: true });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  return <DesktopLayout initialOsTheme={initialOs} onOsChange={handleOsChange} />;
}
