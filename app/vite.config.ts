/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built files go to ../habits so GitHub Pages serves them at /trophy-ai-/habits/
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "../habits", emptyOutDir: true },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
