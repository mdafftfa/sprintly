// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App";
import { AuthProvider } from "./contexts/AuthContext";
import { ConfirmProvider } from "./contexts/ConfirmContext";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./index.css";
import { TimerProvider } from "./hooks/useTimer.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <TimerProvider>
          <ConfirmProvider>
            <App />
            <Toaster
              position="top-right"
              gutter={10}
              containerClassName="safe-top"
              toastOptions={{
                duration: 3000,
                className:
                  "!rounded-lg !border !border-slate-200 !bg-white !px-4 !py-3 !text-sm !font-medium !text-slate-700 !shadow-pop",
                success: {
                  iconTheme: { primary: "#16a34a", secondary: "#ffffff" },
                },
                error: {
                  iconTheme: { primary: "#dc2626", secondary: "#ffffff" },
                },
              }}
            />
          </ConfirmProvider>
        </TimerProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
