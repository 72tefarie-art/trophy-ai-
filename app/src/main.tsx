import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/chewy/400.css";
import "@fontsource/bubblegum-sans/400.css";
import "./styles.css";
import { App } from "./components/App";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
}
