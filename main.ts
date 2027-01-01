/**
 * Curling Clash V3 — 官方打包入口（Node 22.18+ 原生类型剥离直接运行）
 * 将 game/ 与 screenshots/ 拷入输出目录（默认 /output，可用 MAKEFUN_OUTPUT_DIR 覆盖），
 * 调用赛事官方 vendor/makefun-game.ts 的 buildDossier 生成 dossier.json。
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");

const gameSrc = join(rootDir, "game");
const screenshotsSrc = join(rootDir, "screenshots");
const gameDest = join(outputDir, "game");
const screenshotsDest = join(outputDir, "screenshots");

if (!existsSync(join(gameSrc, "index.html"))) {
  throw new Error(`Missing game/index.html in ${gameSrc}`);
}

mkdirSync(outputDir, { recursive: true });
rmSync(gameDest, { recursive: true, force: true });
cpSync(gameSrc, gameDest, { recursive: true, force: true });

mkdirSync(screenshotsSrc, { recursive: true });
rmSync(screenshotsDest, { recursive: true, force: true });
cpSync(screenshotsSrc, screenshotsDest, { recursive: true, force: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(outputDir, caps);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`[pack] game/, screenshots/ 与 dossier.json (${dossier.length} bytes) 已写入 ${outputDir}`);
