import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import pwaPlugin, { woff2Only } from "./src/pwa/pwaPlugin.js";

export default defineConfig({
  plugins: [woff2Only(), react(), tailwindcss(), pwaPlugin()],
  server: {
    port: 5173,
  },
});
