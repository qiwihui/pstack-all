import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

import {
  defaultStageBase,
  describeStep,
  detect,
  executeStep,
  HARNESSES,
} from "./installer.mjs";

const USAGE = `Usage: pstack-all [options]

Install pstack into the agent harnesses on this machine.

Options:
  --only <ids>         Comma list of harness ids to install into
  --workspace <dir>    Install into <dir>/.agents/{plugins,skills} (for agy, skills)
  --symlink            Symlink plugin directory instead of copying (for agy)
  --cli                Force \`agy plugin install\` for Antigravity
  --copy               Force file copy into ~/.gemini/config/plugins/pstack for Antigravity
  --yes, -y            Install into every detected harness without prompting
  --dry-run            Print planned steps without running or writing anything
  --list               Show supported harnesses and whether each is detected on PATH
  --version, -v        Print version
  --help, -h           Show this help

Harness ids: ${HARNESSES.map((h) => h.id).join(", ")}
Run in a terminal for an interactive picker, or pass --only or --yes.
`;

class UsageError extends Error {}

function readVersion() {
  const pkgPath = join(dirname(fileURLToPath(import.meta.url)), "..", "package.json");
  return JSON.parse(readFileSync(pkgPath, "utf8")).version;
}

const idList = (value) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function parseArgs(argv) {
  const opts = {
    only: null,
    workspace: null,
    symlink: false,
    cli: false,
    copy: false,
    yes: false,
    dryRun: false,
    list: false,
    version: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--only") {
      const val = argv[++i];
      opts.only = val ? idList(val) : [];
      if (opts.only.length === 0) throw new UsageError("--only needs a comma list of ids");
    } else if (arg.startsWith("--only=")) {
      opts.only = idList(arg.slice(7));
      if (opts.only.length === 0) throw new UsageError("--only needs a comma list of ids");
    } else if (arg === "--workspace") {
      const val = argv[++i];
      if (!val) throw new UsageError("--workspace requires a directory path");
      opts.workspace = val;
    } else if (arg.startsWith("--workspace=")) {
      const val = arg.slice(12);
      if (!val) throw new UsageError("--workspace requires a directory path");
      opts.workspace = val;
    } else if (arg === "--symlink") opts.symlink = true;
    else if (arg === "--cli") opts.cli = true;
    else if (arg === "--copy") opts.copy = true;
    else if (arg === "--yes" || arg === "-y") opts.yes = true;
    else if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--list") opts.list = true;
    else if (arg === "--version" || arg === "-v") opts.version = true;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else throw new UsageError(`unknown argument: ${arg}`);
  }
  if (opts.cli && opts.copy) throw new UsageError("--cli and --copy cannot be combined");
  if (opts.cli && opts.workspace) throw new UsageError("--cli and --workspace cannot be combined");
  return opts;
}

function pickByIds(ids) {
  const unknown = ids.filter((id) => !HARNESSES.some((h) => h.id === id));
  if (unknown.length > 0) throw new UsageError(`unknown harness id: ${unknown.join(", ")}`);
  const uniq = [...new Set(ids)];
  return HARNESSES.filter((h) => uniq.includes(h.id));
}

function printList(detected, out) {
  HARNESSES.forEach((h, i) => {
    const mark = detected.has(h.id) ? "x" : " ";
    out(`  ${String(i + 1).padStart(2)}. [${mark}] ${h.id.padEnd(8)} ${h.name}`);
  });
}

async function chooseInteractively(detected, out, rl) {
  out("Agent harnesses ([x] = found on PATH):");
  printList(detected, out);
  const answer = (
    await rl.question("Install into [Enter = detected, a = all, or numbers/ids like 1,5,agy]: ")
  ).trim();
  if (answer === "") return HARNESSES.filter((h) => detected.has(h.id));
  if (answer === "a") return HARNESSES;
  const tokens = answer.split(/[,\s]+/).filter(Boolean);
  return pickByIds(tokens.map((t) => HARNESSES[Number(t) - 1]?.id ?? t));
}

function installHarness(harness, ctx, detected) {
  if (harness.id !== "agy" && harness.bin !== null && !detected.has(harness.id)) {
    return { status: "failed", detail: `${harness.bin} not found on PATH` };
  }
  if (harness.id === "agy" && ctx.cli && !detected.has("agy")) {
    return { status: "failed", detail: "agy not found on PATH" };
  }
  const outcomes = [];
  for (const step of harness.steps(ctx)) {
    ctx.log(`  ${describeStep(step)}`);
    const outcome = executeStep(step, ctx);
    if (outcome.detail) ctx.log(`  ${outcome.detail}`);
    if (!outcome.ok) return { status: "failed", detail: outcome.detail };
    outcomes.push(outcome);
  }
  if (outcomes.every((o) => o.skipped)) return { status: "skipped" };
  return { status: "ok" };
}

export async function main(argv, overrides = {}) {
  const env = overrides.env ?? process.env;
  const home = overrides.home ?? env.HOME ?? homedir();
  const platform = overrides.platform ?? process.platform;
  const log = overrides.log ?? console.log;
  const errLog = overrides.errLog ?? console.error;
  const isTTY = overrides.isTTY ?? Boolean(process.stdin.isTTY && process.stdout.isTTY);

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    errLog(`${error.message}\n\n${USAGE}`);
    return 2;
  }

  if (opts.help) {
    log(USAGE);
    return 0;
  }
  if (opts.version) {
    log(readVersion());
    return 0;
  }

  const ctx = {
    home,
    env,
    platform,
    workspace: opts.workspace,
    symlink: opts.symlink,
    cli: opts.cli,
    copy: opts.copy,
    stageBase: defaultStageBase({ home, env }),
    pkgRoot: overrides.pkgRoot,
    log,
  };

  const detected = new Set(HARNESSES.filter((h) => detect(h, ctx)).map((h) => h.id));
  if (opts.list) {
    printList(detected, log);
    return 0;
  }

  const interactive = !opts.only && !opts.yes;
  if (interactive && !isTTY) {
    errLog(`No terminal to ask in.\n\n${USAGE}`);
    return 2;
  }

  let selected;
  let rl = null;
  try {
    if (opts.only) selected = pickByIds(opts.only);
    else if (opts.yes) selected = HARNESSES.filter((h) => detected.has(h.id));
    else {
      rl = createInterface({ input: process.stdin, output: process.stdout });
      selected = await chooseInteractively(detected, log, rl);
    }
  } catch (error) {
    rl?.close();
    if (!(error instanceof UsageError)) throw error;
    errLog(`${error.message}\n\n${USAGE}`);
    return 2;
  }

  if (selected.length === 0) {
    rl?.close();
    log("No matching harnesses selected or detected on PATH. Use --only agy,skills to install directly.");
    return 0;
  }

  log(opts.dryRun ? "\nPlanned steps (dry run, nothing will change):" : "\nPlanned steps:");
  for (const h of selected) {
    log(`\n${h.id} (${h.name})`);
    for (const step of h.steps(ctx)) log(`  ${describeStep(step)}`);
  }

  if (opts.dryRun) {
    rl?.close();
    return 0;
  }

  if (rl) {
    const go = (await rl.question("\nProceed? [Y/n] ")).trim().toLowerCase();
    rl.close();
    if (go !== "" && go !== "y" && go !== "yes") {
      log("Cancelled.");
      return 0;
    }
  }

  const results = [];
  for (const h of selected) {
    log(`\n== ${h.id} ==`);
    results.push([h, installHarness(h, ctx, detected)]);
  }

  log("\nSummary");
  for (const [h, r] of results) {
    log(`  ${h.id.padEnd(8)} ${r.status}${r.detail ? ` (${r.detail})` : ""}`);
  }
  return results.some(([, r]) => r.status === "failed") ? 1 : 0;
}
