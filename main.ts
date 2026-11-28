// Entry point for this make.fun game submission.
//
// What this little program does, in plain terms:
//   * It sanity-checks the package that sits next to it before doing
//     any real work, so a broken submission fails loudly and early
//     instead of producing a half-copied output folder.
//   * Once those checks pass, it assembles the deliverable: the
//     playable game files and the screenshots that show it off are
//     copied into the output directory.
//   * Finally it asks the vendored helper to describe everything that
//     was gathered, and saves that description as dossier.json so the
//     judges can see exactly what was handed in.

import { existsSync, statSync, readdirSync, mkdirSync, cpSync, writeFileSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// Limits the scorer works to. They are gathered here, in one place,
// so the numbers handed to the dossier builder are easy to audit.
const SCORER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Work out where this file lives, and where the finished package
// should be written. The environment variable wins when it is set;
// otherwise we fall back to the conventional output location.
const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const gameDir = join(entryDir, "game");
const screenshotsDir = join(entryDir, "screenshots");

// --- Pre-flight checks -------------------------------------------------
// Nothing is copied until every check below has passed.

// The game has to have a front door: without its index page there is
// simply nothing for a player (or a judge) to open.
if (!existsSync(join(gameDir, "index.html"))) {
  console.error("Error: game/index.html is missing next to main.ts; there is no game to hand in.");
  process.exit(1);
}

// Screenshots are the judges' window into the game, so we need a
// small handful of them — not too few to judge by, not more than
// the scorer accepts.
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg"]);

let screenshotNames: string[] = [];
if (existsSync(screenshotsDir)) {
  screenshotNames = readdirSync(screenshotsDir).filter((name) =>
    IMAGE_EXTENSIONS.has(extname(name).toLowerCase()),
  );
}

if (screenshotNames.length < 3 || screenshotNames.length > SCORER_CAPS.screenshots.max) {
  console.error(
    `Error: expected between 3 and ${SCORER_CAPS.screenshots.max} screenshots (png/jpg/jpeg) in screenshots/, but found ${screenshotNames.length}.`,
  );
  process.exit(1);
}

// A single oversized screenshot would be rejected downstream, so
// catch it here and name the offending file plainly.
for (const name of screenshotNames) {
  const size = statSync(join(screenshotsDir, name)).size;
  if (size > SCORER_CAPS.screenshots.max_bytes) {
    console.error(
      `Error: screenshot "${name}" is ${size} bytes, which exceeds the ${SCORER_CAPS.screenshots.max_bytes}-byte limit per screenshot.`,
    );
    process.exit(1);
  }
}

// --- Assemble the output ----------------------------------------------

// Lay out the output folder, drop the game into it as-is (keeping
// its own game/ folder), and give the screenshots a folder alongside.
mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, "game"), { recursive: true });

const outputScreenshotsDir = join(outputDir, "screenshots");
mkdirSync(outputScreenshotsDir, { recursive: true });
cpSync(screenshotsDir, outputScreenshotsDir, { recursive: true });

// Ask the vendored helper to catalogue what now sits in the output
// directory, then persist that catalogue next to the files it lists.
const dossier = buildDossier(outputDir, SCORER_CAPS);
writeFileSync(join(outputDir, "dossier.json"), dossier);

console.log(
  `Done: game and ${screenshotNames.length} screenshots were handed in; dossier.json was written to ${outputDir}.`,
);
