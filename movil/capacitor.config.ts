import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "mx.itson.mesaabierta.ruta",
  appName: "Mesa Abierta en ruta",
  webDir: "dist",
  server: { cleartext: true },
  plugins: {
    CapacitorHttp: { enabled: true },
    SystemBars: { insetsHandling: "css", style: "DARK" },
  },
};
export default config;
