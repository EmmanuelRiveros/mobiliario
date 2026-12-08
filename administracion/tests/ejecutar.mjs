import { fileURLToPath } from "node:url";
import { mkdir } from "node:fs/promises";
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
await mkdir(".tmp/avance4", { recursive: true });
await import("./catalogo.mjs");
await import("./operaciones.mjs");
