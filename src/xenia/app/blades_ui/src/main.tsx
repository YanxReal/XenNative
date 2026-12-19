import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./globals.css";
import { useNative } from "@bridge/native";
import { startGamepad } from "@app/ui/gamepad";
import { usePreferences } from "@app/ui/preferences";
import { XboxOneShell } from "@ui-1x/x1/shell";

function App() {
  const state = useNative();

  // Apply the saved theme, color vision, motion and language before the first
  // screen is drawn.
  usePreferences();

  return <XboxOneShell state={state} />;
}

startGamepad();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
