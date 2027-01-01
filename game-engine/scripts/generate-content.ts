import fg from "fast-glob";
import { access, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve, relative, dirname, extname, sep } from "node:path";
import { validateContent } from "../src/content/validate.ts";
import type { AnyContentDefinition, ImageAsset } from "../src/content/types.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const contentRoot = resolve(root, "src/content");
const files = (await fg("src/content/records/**/*.ts", { cwd: root, absolute: true, ignore: ["**/*.test.ts", "**/character-mira.ts", "**/scene-harbor.ts", "**/scene-pier.ts"] })).sort();

const entries: Array<{ file: string; record: AnyContentDefinition }> = [];
for (const file of files) {
  const module = await import(pathToFileURL(file).href) as { default?: AnyContentDefinition; content?: AnyContentDefinition };
  const record = module.default ?? module.content;
  if (!record) throw new Error(`${relative(root, file)} must default-export one content object (or export it as content).`);
  entries.push({ file, record });
}

validateContent(entries.map(({ record }) => record));
const imports: string[] = [];
const generatedRecords: string[] = [];
let assetIndex = 0;

const modulePath = (file: string) => `./${relative(contentRoot, file).replaceAll("\\", "/").replace(/\.ts$/, ".js")}`;
const imageSource = (asset: ImageAsset) => typeof asset === "string" ? asset : asset.src;

async function resolveEntityImage(asset: ImageAsset, recordFile: string, field: string): Promise<string> {
  const source = imageSource(asset);
  if (!source.startsWith("./")) throw new Error(`${relative(root, recordFile)}: ${field} must be a local relative image path such as "./portrait.svg".`);
  const imageFile = resolve(dirname(recordFile), source);
  const insideFolder = relative(dirname(recordFile), imageFile);
  const extension = extname(imageFile).toLowerCase();
  if (insideFolder.startsWith(`..${sep}`) || insideFolder === ".." || ![".svg", ".png", ".jpg", ".jpeg", ".webp"].includes(extension)) {
    throw new Error(`${relative(root, recordFile)}: ${field} must be a local SVG, PNG, JPG, or WebP inside the entity folder.`);
  }
  try { await access(imageFile); } catch { throw new Error(`${relative(root, recordFile)}: ${field} image not found: ${source}`); }
  const alias = `asset${assetIndex++}`;
  imports.push(`import ${alias} from ${JSON.stringify(modulePath(imageFile))};`);
  return alias;
}

for (let index = 0; index < entries.length; index += 1) {
  const { file, record } = entries[index]!;
  const recordAlias = `record${index}`;
  imports.push(`import ${recordAlias} from ${JSON.stringify(modulePath(file))};`);
  if (record.kind === "scene") {
    const alias = await resolveEntityImage(record.backgroundImage, file, "backgroundImage");
    generatedRecords.push(`{ ...${recordAlias}, backgroundImage: ${alias} }`);
  } else if (record.kind === "character") {
    const portrait = await resolveEntityImage(record.portrait, file, "portrait");
    const sprite = await resolveEntityImage(record.spriteSheet.src, file, "spriteSheet.src");
    generatedRecords.push(`{ ...${recordAlias}, portrait: ${portrait}, spriteSheet: { ...${recordAlias}.spriteSheet, src: ${sprite} } }`);
  } else {
    generatedRecords.push(recordAlias);
  }
}

const target = resolve(contentRoot, "generated.ts");
const output = `${imports.join("\n")}\nimport { validateContent } from "./validate.js";\nexport const content = validateContent([${generatedRecords.join(", ")}]);\nexport default content;\n`;
await mkdir(dirname(target), { recursive: true });
await writeFile(target, output);
console.log(`Validated and registered ${entries.length} content record(s) and ${assetIndex} co-located image asset(s).`);
