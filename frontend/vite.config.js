import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import pwaPlugin, { woff2Only } from "./src/pwa/pwaPlugin.js";

// Two HTML entries so the kids version installs as its own app (own name, icon, start URL).
export default defineConfig({
  plugins: [woff2Only(), react(), tailwindcss(), pwaPlugin()],
  build: {
    rollupOptions: { input: { main: "index.html", kids: "kids/index.html" } },
  },
  server: {
    port: 5173,
  },
});
