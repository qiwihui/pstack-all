#!/usr/bin/env node
// CodeBuddy SessionStart hook: injects the pstack routing mandate and the
// validated role lines from the user's pstack model sheet. Zero dependencies.

import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CONTEXT_FILE = join(HERE, "session-start-context.md");
const HARNESS_FILE = join(HERE, "session-start-codebuddy.md");
const CLOSE_TAG = "</EXTREMELY_IMPORTANT>";
const MAX_ROLE_LINES = 30;
const INJECTION = /ignore|system|<\//i;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:/-]*(?:@(?:minimal|low|medium|high|xhigh|max))?$/;

// Role names are matched verbatim and case-sensitively.
const ROLES = [
  "feature, refactoring",
  "bug-fix",
  "perf-issue",
  "hillclimb",
  "judgment and prose",
  "arena runners",
  "arena cross-judge pool",
  "swarm workers",
  "interrogate reviewers",
  "default effort",
  "panel vendors",
];

const SHEET_PREAMBLE =
  "These are the user's saved pstack model choices from the CodeBuddy model sheet. " +
  "Each role line is an explicit model instruction for the `Agent` tool's `model` parameter; " +
  "`inherit-parent` or `auto` omits `model`. Use these instead of reading the sheet:";

// CodeBuddy stores ~/.codebuddy under USERPROFILE on Windows, but a Git Bash
// shell can point HOME at an unrelated directory. Try every plausible home.
function homeDirs() {
  const dirs = [];
  const push = (dir) => {
    if (dir && !dirs.includes(dir)) dirs.push(dir);
  };
  if (process.platform === "win32") {
    push(process.env.USERPROFILE);
    push(process.env.HOME);
  } else {
    push(process.env.HOME);
  }
  try {
    push(homedir());
  } catch {}
  return dirs;
}

function readStdin() {
  if (process.stdin.isTTY) return Promise.resolve("");
  return new Promise((resolve) => {
    let data = "";
    const done = () => resolve(data);
    const timer = setTimeout(done, 500);
    timer.unref?.();
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.once("end", () => {
      clearTimeout(timer);
      done();
    });
    process.stdin.once("error", () => {
      clearTimeout(timer);
      done();
    });
  });
}

function readSheet(path) {
  try {
    return readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  } catch {
    return null;
  }
}

function findSheet() {
  const candidates = [];
  const project = process.env.CODEBUDDY_PROJECT_DIR;
  if (project) candidates.push(join(project, ".codebuddy", "pstack-models.md"));
  for (const dir of homeDirs()) candidates.push(join(dir, ".codebuddy", "pstack-models.md"));
  for (const path of candidates) {
    try {
      if (existsSync(path) && statSync(path).isFile() && readFileSync(path)) return path;
    } catch {}
  }
  return null;
}

function parseSheet(text) {
  const known = new Set(ROLES);
  const lines = [];
  let off = false;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    if (/^session hook\s*:\s*off$/i.test(line)) {
      off = true;
      continue;
    }
    if (INJECTION.test(line)) continue;

    const colon = line.indexOf(":");
    if (colon < 1) continue;
    const role = line.slice(0, colon).trim();
    if (!known.has(role)) continue;

    const values = line
      .slice(colon + 1)
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    if (values.length === 0 || !values.every((value) => IDENTIFIER.test(value))) continue;

    lines.push(`${role}: ${values.join(", ")}`);
    if (lines.length >= MAX_ROLE_LINES) break;
  }

  return { lines, off };
}

function readOptional(path) {
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return "";
  }
}

function composeContext(roleLines, found) {
  let context;
  try {
    context = readFileSync(CONTEXT_FILE, "utf8");
  } catch {
    context = "<EXTREMELY_IMPORTANT>\nYou have pstack.\n";
  }

  const roles =
    roleLines.length > 0
      ? `${SHEET_PREAMBLE}\n${roleLines.join("\n")}`
      : found
        ? "sheet invalid: no valid role lines"
        : "";
  const harness = readOptional(HARNESS_FILE);
  let block = harness;
  if (roles) block = block ? `${block}\n\n${roles}` : roles;

  if (!block) return context;

  const at = context.lastIndexOf(CLOSE_TAG);
  if (at >= 0) {
    const head = context.slice(0, at).replace(/\n+$/, "");
    return `${head}\n\n${block}\n\n${context.slice(at)}`;
  }
  return `${context.replace(/\n+$/, "")}\n\n${block}\n`;
}

function fallbackContext() {
  return (
    "<EXTREMELY_IMPORTANT>\n" +
    "You have pstack.\n\n" +
    "Invoke the `/pstack:poteto-mode` skill and follow its instructions when a task touches more than one file, " +
    "involves a design choice, or is a bug whose cause is not yet known.\n" +
    "</EXTREMELY_IMPORTANT>\n"
  );
}

function emit(additionalContext) {
  const payload = {
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext },
    suppressOutput: true,
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function main() {
  // stdin carries the hook payload. Keep it non-blocking and ignore parse errors.
  try {
    const raw = await readStdin();
    if (raw.trim()) JSON.parse(raw);
  } catch {}

  if (process.env.PSTACK_SESSION_HOOK === "off") return;

  let roleLines = [];
  let found = false;
  try {
    const sheet = findSheet();
    if (sheet) {
      found = true;
      const parsed = parseSheet(readSheet(sheet) ?? "");
      if (parsed.off) return;
      roleLines = parsed.lines;
    }
  } catch {
    // A bad sheet must never block the session; fall through to the mandate.
  }

  let context;
  try {
    context = composeContext(roleLines, found);
  } catch {
    context = fallbackContext();
  }
  emit(context);
}

main().catch(() => {
  emit(fallbackContext());
});
