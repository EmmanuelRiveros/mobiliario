import { defineConfig } from "vite";
export default defineConfig({
  server: {
    fs: { allow: [".."] },
    proxy: {
      "/servicio": {
        target: "http://127.0.0.1:3001",
        rewrite: (p) => p.replace(/^\/servicio/, ""),
      },
    },
  },
});
