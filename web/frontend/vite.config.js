// web/frontend/vite.config.js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: process.env.PORT || 3001,
    allowedHosts: [".trycloudflare.com"],
    // Proxy API calls to your Express backend during development
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.BACKEND_PORT || 3000}`,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "../public", // Express serves static files from here
  },
});
