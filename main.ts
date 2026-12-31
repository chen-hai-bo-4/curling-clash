import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_SCHEMA,
  buildDossier,
  canonicalJson,
  htmlFacts,
  importOrder,
  readGameTree,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

const gameSrc = join(rootDir, "game");
const screenshotsSrc = join(rootDir, "screenshots");

const gameDest = join(outputDir, "game");
const screenshotsDest = join(outputDir, "screenshots");

if (!existsSync(gameSrc) || !existsSync(join(gameSrc, "index.html"))) {
  throw new Error(`Missing game/index.html in ${gameSrc}`);
}

mkdirSync(outputDir, { recursive: true });
rmSync(gameDest, { recursive: true, force: true });
cpSync(gameSrc, gameDest, { recursive: true, force: true });

mkdirSync(screenshotsSrc, { recursive: true });
rmSync(screenshotsDest, { recursive: true, force: true });
mkdirSync(screenshotsDest, { recursive: true });
cpSync(screenshotsSrc, screenshotsDest, { recursive: true, force: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Pre-submission fallback while screenshots/ is intentionally empty:
 * buildDossier requires at least one screenshot for the cover. Once images are
 * placed in screenshots/, main.ts always uses official buildDossier directly.
 */
function buildDossierWithoutScreenshots(dir: string, caps: DossierCaps): Uint8Array {
  const max = caps.text_max_bytes;
  const gameDir = join(dir, "game");
  const tree = readGameTree(gameDir, {
    game_max_files: caps.game_max_files,
    game_max_bytes: caps.game_max_bytes,
    game_path_max_bytes: caps.game_path_max_bytes,
  });
  const sum = (list: { bytes: number }[]) => list.reduce((n, f) => n + f.bytes, 0);
  const sourceFiles = tree.files.filter((f) => f.cls === "source");
  const vendoredFiles = tree.files.filter((f) => f.cls === "asset" && f.path.startsWith("vendor/"));
  const byExt = new Map<string, { n: number; bytes: number }>();
  for (const f of tree.files.filter((f) => f.cls === "asset")) {
    const ext = f.path.split(".").pop() ?? "(none)";
    const cur = byExt.get(ext) ?? { n: 0, bytes: 0 };
    cur.n++; cur.bytes += f.bytes;
    byExt.set(ext, cur);
  }
  const extText = [...byExt.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([ext, v]) => `${ext} ${v.n} (${v.bytes} bytes)`).join(", ");

  const gameLines = [
    "## Game", "",
    `Source files: ${sourceFiles.length} (${sum(sourceFiles)} bytes)`,
    `Vendored files: ${vendoredFiles.length} (${sum(vendoredFiles)} bytes)`,
    `Assets: ${extText === "" ? "none" : extText}`,
    `Totals: ${tree.count} files and directories (${tree.totalBytes} bytes)`,
    "", "## Sources", "", "",
  ].join("\n");

  const sources = sourceFiles.map((f) => ({
    path: f.path,
    bytes: new Uint8Array(readFileSync(join(gameDir, f.path))),
  }));
  const indexEntry = sources.find((s) => s.path === "index.html");
  if (!indexEntry) throw new Error("game/index.html missing in copied output");
  const facts = htmlFacts(new TextDecoder().decode(indexEntry.bytes));
  const ordered = importOrder(sources, facts).filter((p) => p !== "index.html");
  const seen = new Set<string>(["index.html", ...ordered]);
  const rest = sources.map((s) => s.path).filter((p) => !seen.has(p)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const order = ["index.html", ...ordered, ...rest];
  const byPath = new Map(sources.map((s) => [s.path, s]));

  let out = gameLines;
  for (const path of order) {
    const entry = byPath.get(path)!;
    const t = new TextDecoder().decode(entry.bytes);
    let longest = 0;
    for (const m of t.matchAll(/`+/g)) longest = Math.max(longest, m[0].length);
    const fence = "`".repeat(Math.max(3, longest + 1));
    const lang = path.split(".").pop() ?? "";
    const lines = t.length === 0 ? 0 : t.split("\n").length - (t.endsWith("\n") ? 1 : 0);
    const bytes = entry.bytes.length;
    out += `### game/${path} (${lines} ${lines === 1 ? "line" : "lines"}, ${bytes} bytes)\n\n`;
    out += `${fence}${lang}\n${t}${t.endsWith("\n") ? "" : "\n"}${fence}\n\n`;
  }
  out = out.replace(/\n+$/, "\n");
  if (Buffer.byteLength(out, "utf8") > max) {
    throw new Error(`Dossier text ${Buffer.byteLength(out, "utf8")} exceeds text_max_bytes ${max}`);
  }
  const doc = { schema: DOSSIER_SCHEMA, cover: 0, text: out, images: [] as unknown[] };
  const bytes = Buffer.from(canonicalJson(doc), "utf8");
  if (bytes.length > DOSSIER_MAX_BYTES) throw new Error("Dossier exceeds DOSSIER_MAX_BYTES");
  return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length);
}

const hasScreenshots = readdirSync(screenshotsDest).some((name) => !name.startsWith("."));

let dossierBytes: Uint8Array;
if (hasScreenshots) {
  dossierBytes = buildDossier(outputDir, caps);
} else {
  dossierBytes = buildDossierWithoutScreenshots(outputDir, caps);
  console.log("Note: screenshots/ is empty, so dossier.json was written without cover images.");
  console.log("      Add PNG/JPG screenshots to screenshots/ and re-run node main.ts for an official buildDossier.");
}

writeFileSync(join(outputDir, "dossier.json"), dossierBytes);

console.log(`Curling Clash V2 packaged: game/ and screenshots/ -> ${outputDir}`);
console.log(`Dossier written to ${join(outputDir, "dossier.json")} (${dossierBytes.byteLength} bytes)`);
