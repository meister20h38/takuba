import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const REPO_NAME = "takuba";

export default defineConfig(() => ({
  base: process.env.GITHUB_PAGES === "true" ? `/${REPO_NAME}/` : "/",
  plugins: [react(), tailwindcss()],
}));
