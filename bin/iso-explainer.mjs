#!/usr/bin/env node
// iso-explainer CLI — install the skill, or run its scripts without installing.
//   npx iso-explainer install [--project] [--dir <path>] [--force]
//   npx iso-explainer make|build|validate|snapshot|harvest|vectorize <args…>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.join(PKG, 'skills', 'iso-explainer');
const COMMANDS = ['make', 'build', 'validate', 'snapshot', 'harvest', 'vectorize'];
const { version } = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));

const HELP = `iso-explainer ${version}

Usage:
  npx iso-explainer install              install the skill for Claude Code (~/.claude/skills/iso-explainer)
  npx iso-explainer install --project    install into ./.claude/skills/iso-explainer (commit it with your repo)
  npx iso-explainer install --dir <path> install into <path>/iso-explainer (any agent's skills folder)
                            --force      overwrite an existing install
  npx iso-explainer make .iso-explainer/<id>/course.json       validate → fix → build → audit until clean (make-report.json)
  npx iso-explainer validate course.json
  npx iso-explainer build .iso-explainer/<id>/course.json      → .iso-explainer/<id>/index.html
  npx iso-explainer snapshot .iso-explainer/<id>/index.html --viewport all --theme both   → shots/ beside it
  npx iso-explainer harvest <repo> --out .iso-explainer/<id>/dossier          story: decisions, git, sessions (opt-in)
  npx iso-explainer harvest <repo> --mode docs --out .iso-explainer/<id>/structure   docs: components + course skeleton
  npx iso-explainer vectorize logo.png -o .iso-explainer/<id>/art/logo.svg      PNG/JPG → clean SVG for course art

Other agents (Codex, Cursor, Gemini CLI…): npx skills add actus7/iso-explainer
`;

export function install(dest, { force = false } = {}) {
  if (fs.existsSync(dest)) {
    if (!force) throw new Error(`${dest} already exists. Pass --force to overwrite.`);
    fs.rmSync(dest, { recursive: true, force: true });
  }
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(ROOT, dest, { recursive: true, filter: (src) => path.basename(src) !== 'node_modules' });
  return dest;
}

function installDir(args) {
  const i = args.indexOf('--dir');
  if (i >= 0) {
    if (!args[i + 1]) throw new Error('--dir needs a path');
    return path.resolve(args[i + 1]);
  }
  if (args.includes('--project')) return path.resolve('.claude', 'skills');
  return path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'skills');
}

async function main([cmd, ...rest]) {
  if (!cmd || cmd === '-h' || cmd === '--help') { console.log(HELP); return cmd ? 0 : 2; }
  if (cmd === '-v' || cmd === '--version') { console.log(version); return 0; }
  if (cmd === 'install') {
    try {
      const dest = install(path.join(installDir(rest), 'iso-explainer'), { force: rest.includes('--force') });
      console.log(`✓ iso-explainer ${version} installed → ${dest}\n  Restart your agent, then ask: "explain our checkout architecture as an isometric diagram".`);
      return 0;
    } catch (e) { console.error(`✗ ${e.message}`); return 1; }
  }
  if (COMMANDS.includes(cmd)) {
    // The scripts read process.argv themselves and set their own exit code.
    const script = path.join(ROOT, 'scripts', `${cmd}.mjs`);
    process.argv = [process.argv[0], script, ...rest];
    await import(pathToFileURL(script).href);
    return undefined;
  }
  console.error(`Unknown command "${cmd}".\n\n${HELP}`);
  return 2;
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const code = await main(process.argv.slice(2));
  if (code !== undefined) process.exit(code);
}
