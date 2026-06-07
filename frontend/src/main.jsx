// Application entry point — this file is the first module Vite executes.
// It mounts the React component tree into the static HTML shell (index.html).

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css"; // Global styles applied before any component renders

const rootElement = document.getElementById("root");

// Fail fast with a clear message if index.html is missing the #root div,
// rather than letting React throw a cryptic internal error downstream.
if (!rootElement) {
  throw new Error("Root element not found");
}

// createRoot is the React 18 API for concurrent-mode rendering.
// It replaces the legacy ReactDOM.render() and enables features like
// automatic batching and the useTransition / Suspense improvements.
ReactDOM.createRoot(rootElement).render(
  // StrictMode wraps the app in development only — it has no effect in
  // production builds. It intentionally double-invokes renders and effects
  // to surface side-effects and highlight deprecated API usage early.
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
