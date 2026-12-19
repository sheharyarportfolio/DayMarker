import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./", // lets the built app load from a file inside Electron
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
});
