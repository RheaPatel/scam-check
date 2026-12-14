// Try the checker without WhatsApp:  npm run check -- "message text" [--image shot.png] [--hindi]
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { check } from "./check.js";
import { runChecks } from "./checks.js";
import type { Image } from "./types.js";

const args = process.argv.slice(2);
const lang = args.includes("--hindi") ? "hi" : "en";
const at = args.indexOf("--image");
const file = at >= 0 ? args[at + 1] : undefined;
const text = args.filter((a, i) => !a.startsWith("--") && !(at >= 0 && i === at + 1)).join(" ");

let image: Image | undefined;
if (file) {
  const types: Record<string, Image["mediaType"]> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
  image = { data: readFileSync(file), mediaType: types[extname(file).toLowerCase()] ?? "image/png" };
}

if (process.env.GROQ_API_KEY) {
  console.log(await check(text, image, lang));
} else {
  console.log("No GROQ_API_KEY set: running the code checks only.");
  console.log(JSON.stringify(await runChecks({ text }), null, 2));
}
