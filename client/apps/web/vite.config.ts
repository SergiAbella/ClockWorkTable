import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      // La API ASP.NET corre en local en el puerto 5080.
      "/api": "http://localhost:5080",
    },
  },
});
