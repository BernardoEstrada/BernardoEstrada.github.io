import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

const LandingPage = lazy(() => import("./LandingPage"));
const NotFoundPage = lazy(() => import("./NotFoundPage"));
const OsPortfolio = lazy(() => import("./portfolios/os/App"));
const EditorPortfolio = lazy(() => import("./portfolios/editor/App"));
const WipPortfolio = lazy(() => import("./portfolios/wip-page/App"));

export default function App() {
  return (
    <BrowserRouter basename="">
      <Suspense fallback={null}>
        <Routes>
          {/* / redirects to the landing page for now (HomePage.tsx kept for later) */}
          <Route path="/" element={<Navigate to="/portfolio" replace />} />
          <Route path="/portfolio" element={<LandingPage />} />
          <Route path="/portfolio/os" element={<OsPortfolio />} />
          <Route path="/portfolio/os/:os" element={<OsPortfolio />} />
          <Route path="/portfolio/wip" element={<WipPortfolio />} />
          <Route path="/portfolio/editor" element={<EditorPortfolio />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
