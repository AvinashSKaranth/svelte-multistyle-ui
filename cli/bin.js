#!/usr/bin/env node
// svelte-multistyle-ui CLI — YAML -> Svelte 5 route page generator.
// Usage: npx svelte-multistyle-ui generate --input page.yaml --output ./src/routes/demo.svelte
import fs from "node:fs";
import { generate } from "./generate.js";
import { installSkill } from "../scripts/install-skill.js";

const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const VERSION = pkg.version || "0.0.0";

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") { flags.help = true; continue; }
    if (a === "-v" || a === "--version") { flags.version = true; continue; }
    if (a === "--dry-run") { flags.dryRun = true; continue; }
    if (a === "-w" || a === "--watch") { flags.watch = true; continue; }
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("-")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

function showHelp() {
  process.stdout.write(`svelte-multistyle-ui — UI code generator

Usage:
  npx svelte-multistyle-ui generate --input <file.yaml> --output <path.svelte> [options]

Subcommands:
  generate            Convert a YAML file into a Svelte 5 route page.
                      Supports the standard verbose schema, a proper nested
                      YAML tree, and a compact indentation-based shorthand
                      (all auto-detected).
  install-skill       Copy the library skill docs into .agents/skills/svelte-multistyle-ui.

Options:
  --input <path>      YAML source file (required)
  --output <path>     Output .svelte path (required unless --dry-run prints to stdout)
  --style, --theme, --mode
                      Accepted for compatibility but not written into the page:
                      style, theme and mode come from initMultistyleUI() in the
                      app layout.
  --dry-run           Print generated Svelte to stdout, do not write a file
  --watch, -w         Re-generate when the input YAML changes
  --help, -h          Show this help
  --version, -v       Show version
`);
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  if (flags.help) { showHelp(); return; }
  if (flags.version) { process.stdout.write(VERSION + "\n"); return; }

  const sub = positional[0];
  if (sub === "install-skill") {
    const target = flags.dir || process.env.INIT_CWD || process.cwd();
    const ok = installSkill(target);
    if (!ok) {
      console.error("Could not install skill (skill directory missing or target is invalid).");
      process.exit(1);
    }
    return;
  }
  if (sub !== "generate") {
    console.error(`Unknown subcommand "${sub || ""}". Run with --help.`);
    process.exit(1);
  }
  if (!flags.input) {
    console.error("Missing required flag: --input <file.yaml>");
    process.exit(1);
  }
  if (!flags.output && !flags.dryRun) {
    console.error('Missing required flag: --output <path.svelte> (or use --dry-run to print to stdout).');
    process.exit(1);
  }

  try {
    await generate({
      input: flags.input,
      output: flags.output,
      style: flags.style,
      theme: flags.theme,
      mode: flags.mode,
      dryRun: Boolean(flags.dryRun),
      watch: Boolean(flags.watch),
    });
  } catch (err) {
    console.error(`✗ ${err.message}`);
    process.exit(1);
  }
}

main();