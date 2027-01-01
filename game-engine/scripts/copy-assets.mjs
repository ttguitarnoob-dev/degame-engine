import { copyFile, mkdir, readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const source = resolve("src/portal.css");
const target = resolve("dist/portal.css");
await mkdir(dirname(target), { recursive: true });
await copyFile(source, target);

const extensions = new Set([".svg", ".png", ".jpg", ".jpeg", ".webp"]);
async function copyImages(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const from = resolve(directory, entry.name);
        if (entry.isDirectory()) await copyImages(from);
        else if (extensions.has(entry.name.slice(entry.name.lastIndexOf(".")).toLowerCase())) {
            const recordsRoot = resolve("src/content/records");
            const relativeInsideRecords = from.slice(recordsRoot.length + 1);
            const to = resolve("dist/content/records", relativeInsideRecords);
            await mkdir(dirname(to), { recursive: true });
            await copyFile(from, to);
        }
    }
}
await copyImages(resolve("src/content/records"));
console.log("Copied portal stylesheet and co-located image assets to dist.");
