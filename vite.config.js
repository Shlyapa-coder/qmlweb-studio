import { defineConfig } from "vite";

export default defineConfig({
  // В GitHub Actions VITE_BASE автоматически становится /<repo>/.
  // Локально остаётся обычный корень /.
  base: process.env.VITE_BASE || "/"
});
