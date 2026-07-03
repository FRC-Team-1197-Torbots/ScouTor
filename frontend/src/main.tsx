import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./index.css";
import App from "./App";

registerSW({
  immediate: true,
  onOfflineReady() {
    // Deterministic marker for automated verification and a future hook
    // point for a user-facing "ready to work offline" indicator.
    document.body.dataset.swReady = "true";
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
