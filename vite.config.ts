import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, run `npx wrangler pages dev --proxy 5173 -- npm run dev` or build + `npm run preview`
export default defineConfig({
  plugins: [react()],
});
