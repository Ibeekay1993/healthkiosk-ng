import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter as Router } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import App from "./App";
import "./index.css";
import { AuthProvider } from "./contexts/AuthContext";
import { queryClient } from "./providers/queryClient";
import { initPwaBootstrap } from "./lib/pwaBootstrap";
import { isStaleChunkErrorMessage, recoverFromStaleChunk } from "./lib/chunkRecovery";

if (typeof window !== "undefined" && window.location.search.includes("reload_t=")) {
  try {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("reload_t");
    window.history.replaceState(
      window.history.state,
      "",
      cleanUrl.pathname + cleanUrl.search + cleanUrl.hash,
    );
  } catch {
    // Ignore history API restrictions in embedded webviews
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    void recoverFromStaleChunk(false);
  });

  window.addEventListener("unhandledrejection", (event) => {
    if (isStaleChunkErrorMessage(event.reason)) {
      event.preventDefault();
      void recoverFromStaleChunk(false);
    }
  });
}

initPwaBootstrap();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthProvider>
          <App />
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  </React.StrictMode>,
);
