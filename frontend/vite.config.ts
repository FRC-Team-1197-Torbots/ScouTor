import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false, // registered manually in main.tsx via virtual:pwa-register
      strategies: "generateSW",
      includeAssets: ["favicon.ico", "apple-touch-icon.png"],
      manifest: {
        name: "ScouTor",
        short_name: "ScouTor",
        description: "FRC scouting — offline-first match data collection",
        theme_color: "#141312",
        background_color: "#141312",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Default globPatterns is "**/*.{js,wasm,css,html}" — icons/manifest
        // need to be added explicitly or they silently never get precached.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
        // No runtimeCaching entries — this is what guarantees /api/* is never
        // served from cache. Workbox's generateSW runtime-caches nothing
        // unless told to; don't add a rule here without a real reason.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_API_URL ?? "http://localhost:8000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
