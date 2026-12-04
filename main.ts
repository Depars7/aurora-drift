// Aurora Drift — entrypoint (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from beside this file to
// /output (or MAKEFUN_OUTPUT_DIR) and writes /output/dossier.json with the
// vendored make.fun library's buildDossier.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The dossier is what the judge reads, so this program refuses loudly when
// the tree breaks a cap instead of writing a bad dossier.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's gate): text budget for the dossier,
// screenshot count/size, and the game tree's file/size/path caps.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

if (!existsSync(join(here, 'game', 'index.html'))) {
  fail('game/index.html is missing — nothing to hand in.');
}
if (!existsSync(join(here, 'screenshots'))) {
  fail('screenshots/ is missing — the judge needs 3 or 4 screenshots.');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

let dossier: string;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written: ${err.message}`);
  }
  throw err;
}

writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
