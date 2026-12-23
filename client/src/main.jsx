import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

function applyTimeOfDayTheme() {
  const hour = new Date().getHours();
  const dark = hour < 7 || hour >= 19;
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  const theme = document.querySelector('meta[name="theme-color"]');
  if (theme) theme.setAttribute("content", dark ? "#1c1917" : "#f3f3f3");
}

applyTimeOfDayTheme();
window.setInterval(applyTimeOfDayTheme, 60 * 1000);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
