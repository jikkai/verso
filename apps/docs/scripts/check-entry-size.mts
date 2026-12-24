import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const assets = new URL("../dist/assets/", import.meta.url);
const entries = readdirSync(assets).filter((name) => /^app-.+\.js$/.test(name));
if (entries.length !== 1) {
  throw new Error(`Expected one documentation entry script, found ${entries.length}`);
}

const bytes = gzipSync(readFileSync(new URL(entries[0]!, assets))).length;
const budget = 300_000;
console.log(`Documentation entry script is ${bytes} bytes gzipped (budget ${budget}).`);
if (bytes > budget) {
  throw new Error(
    "Documentation entry exceeds its gzip budget. Check icon imports and bundle composition.",
  );
}
