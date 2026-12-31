import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const source = resolve("src/portal.css");
const target = resolve("dist/portal.css");
await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);
console.log("Copied portal stylesheet to dist.");
