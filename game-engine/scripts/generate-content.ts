import fg from "fast-glob";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve, relative, dirname } from "node:path";
import { validateContent } from "../src/content/validate.ts";
import type { AnyContentDefinition } from "../src/content/types.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = (await fg("src/content/records/**/*.ts", { cwd: root, absolute: true, ignore: ["**/*.test.ts"] })).sort();
const records: AnyContentDefinition[] = [];
for (const file of files) {
  const module = await import(pathToFileURL(file).href) as { default?: AnyContentDefinition; content?: AnyContentDefinition };
  const record = module.default ?? module.content;
  if (!record) throw new Error(`${relative(root, file)} must default-export one content object (or export it as content).`);
  records.push(record);
}
const bundle = validateContent(records);
const imports = files.map((file, index) => `import record${index} from ${JSON.stringify(`./${relative(resolve(root, "src/content"), file).replaceAll("\\", "/").replace(/\.ts$/, ".js")}`)};`).join("\n");
const output = `${imports}\nimport { validateContent } from "./validate.js";\nexport const content = validateContent([${files.map((_, index) => `record${index}`).join(", ")}]);\nexport default content;\n`;
const target = resolve(root, "src/content/generated.ts");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, output);
console.log(`Validated and registered ${records.length} content record(s): ${Object.values(bundle).reduce((sum, entries) => sum + (Array.isArray(entries) ? entries.length : 0), 0)} non-game records.`);
