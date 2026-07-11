import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";

const source = process.argv[2];
if (!source) {
  console.error("Использование: npm run engine:local -- /путь/к/qmlweb.js");
  process.exit(1);
}

const input = resolve(source);
const outputDir = resolve("public/vendor");
const output = resolve(outputDir, "qmlweb.js");

await mkdir(outputDir, { recursive: true });
await copyFile(input, output);
console.log(`QmlWeb runtime скопирован: ${output}`);
