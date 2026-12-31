import { fileURLToPath, URL } from "node:url";

import babel from "@rolldown/plugin-babel";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const allowedHost = process.env.DEV_ALLOWED_HOST?.trim();

// https://vite.dev/config/
export default defineConfig({
  server: {
    allowedHosts: [
      "scapegoat-barracuda-underline.ngrok-free.dev",
      ...(allowedHost ? [allowedHost] : []),
    ],
  },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
    babel({
      presets: [reactCompilerPreset()],
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@tabler/icons-react": "@tabler/icons-react/dist/esm/icons/index.mjs",
    },
  },
});
