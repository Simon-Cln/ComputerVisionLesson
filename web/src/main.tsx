import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "katex/dist/katex.min.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/v4.css";
import "./styles/atelier.css";
import App from "./App";
import { ChouetteProvider } from "./lib/chouette";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ChouetteProvider>
        <App />
      </ChouetteProvider>
    </BrowserRouter>
  </StrictMode>,
);
