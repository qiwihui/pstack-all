import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readlinkSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, delimiter, dirname, join, resolve as resolvePath } from "node:path";
import { ROOT, writeTargetToDir } from "./harness.mjs";

const REPO = "qiwihui/pstack-all";
const SKILLS_LABEL =
  "~/.agents/skills (Gemini CLI, DeepSeek Harness, Prime Agent, skills-only Codex)";
const PLUGIN_DESCRIPTION =
  "if you want to go fast, go deep first. pstack helps you write less, but higher quality code. rigorous agent workflows you can parallelize with confidence.";

const run = (...argv) => ({ kind: "run", argv });

const entryExists = (path) => {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
};

export function which(bin, { env = process.env, platform = process.platform } = {}) {
  const dirs = (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean);
  const exts =
    platform === "win32"
      ? (env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean)
      : [""];
  for (const dir of dirs) {
    for (const ext of exts) {
      const file = join(dir, bin + ext);
      try {
        if (!statSync(file).isFile()) continue;
        if (platform !== "win32") accessSync(file, constants.X_OK);
        return file;
      } catch {}
    }
  }
  return null;
}

export function atomicStage(populateFn, destDir) {
  const parent = dirname(destDir);
  mkdirSync(parent, { recursive: true });
  const scratch = mkdtempSync(join(parent, `.pstack-stage-${process.pid}-${basename(destDir)}-`));
  const fresh = join(scratch, "new");
  const old = join(scratch, "old");
  try {
    populateFn(fresh);
    if (entryExists(destDir)) {
      renameSync(destDir, old);
    }
    renameSync(fresh, destDir);
  } catch (error) {
    if (!entryExists(destDir) && entryExists(old)) {
      renameSync(old, destDir);
    }
    throw error;
  } finally {
    if (entryExists(destDir) || !entryExists(old)) {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
}

export function ensureTargetDir(targetName, stageBase, pkgRoot = ROOT) {
  const prebuilt = join(pkgRoot, "harness", "pstack", targetName);
  if (existsSync(prebuilt)) {
    return { dir: prebuilt, staged: false };
  }
  const dest = join(stageBase, targetName);
  atomicStage((tmp) => writeTargetToDir(targetName, tmp), dest);
  return { dir: dest, staged: true };
}

export function stageTargetToDir(targetName, destDir, pkgRoot = ROOT) {
  const prebuilt = join(pkgRoot, "harness", "pstack", targetName);
  if (existsSync(prebuilt)) {
    atomicStage((tmp) => cpSync(prebuilt, tmp, { recursive: true }), destDir);
    return { dir: destDir, source: "prebuilt" };
  }
  atomicStage((tmp) => writeTargetToDir(targetName, tmp), destDir);
  return { dir: destDir, source: "rendered" };
}

export const defaultStageBase = ({ home, env }) =>
  join(env.XDG_DATA_HOME || join(home, ".local", "share"), "pstack-all");

export const HARNESSES = [
  {
    id: "agy",
    name: "Antigravity (agy)",
    bin: "agy",
    needsBundle: true,
    steps: (ctx) => {
      if (ctx.workspace) {
        const dest = join(resolvePath(ctx.workspace), ".agents", "plugins", "pstack");
        return [
          ctx.symlink
            ? { kind: "symlink-target", target: "antigravity", to: dest }
            : { kind: "copy-target", target: "antigravity", to: dest },
        ];
      }
      const hasAgy = which("agy", ctx) !== null;
      if (ctx.cli || (!ctx.copy && !ctx.symlink && hasAgy)) {
        const stagedDir = join(ctx.stageBase, "antigravity");
        return [
          { kind: "stage-target", target: "antigravity", to: stagedDir },
          run("agy", "plugin", "install", stagedDir),
        ];
      }
      const dest = join(ctx.home, ".gemini", "config", "plugins", "pstack");
      return [
        ctx.symlink
          ? { kind: "symlink-target", target: "antigravity", to: dest }
          : { kind: "copy-target", target: "antigravity", to: dest },
      ];
    },
  },
  {
    id: "claude",
    name: "Claude Code",
    bin: "claude",
    needsBundle: false,
    steps: () => [
      run("claude", "plugin", "marketplace", "add", REPO),
      run("claude", "plugin", "install", `pstack@${REPO.split("/")[1]}`),
    ],
  },
  {
    id: "codex",
    name: "Codex",
    bin: "codex",
    needsBundle: false,
    steps: () => [
      run("codex", "plugin", "marketplace", "add", REPO),
      run("codex", "plugin", "add", `pstack@${REPO.split("/")[1]}`),
    ],
  },
  {
    id: "copilot",
    name: "GitHub Copilot",
    bin: "copilot",
    needsBundle: false,
    steps: () => [
      run("copilot", "plugin", "marketplace", "add", REPO),
      run("copilot", "plugin", "install", `pstack@${REPO.split("/")[1]}`),
    ],
  },
  {
    id: "codebuddy",
    name: "CodeBuddy",
    bin: "codebuddy",
    needsBundle: true,
    steps: (ctx) => {
      const to = join(ctx.stageBase, "codebuddy");
      return [
        { kind: "stage-marketplace", target: "codebuddy", to },
        { kind: "hint", text: `Restart CodeBuddy IDE, or run: codebuddy --plugin-dir "${to}"` },
      ];
    },
  },
  {
    id: "skills",
    name: SKILLS_LABEL,
    bin: null,
    needsBundle: true,
    steps: (ctx) => {
      const stageDir = join(ctx.stageBase, "skills");
      const targetSkillsDir = ctx.workspace
        ? join(resolvePath(ctx.workspace), ".agents", "skills")
        : join(ctx.home, ".agents", "skills");
      return [
        { kind: "stage-target", target: "skills", to: stageDir },
        { kind: "link-skills", from: join(stageDir, "skills"), to: targetSkillsDir, stageRoot: stageDir },
      ];
    },
  },
];

export const detect = (harness, ctx) => harness.bin !== null && which(harness.bin, ctx) !== null;

export function describeStep(step) {
  switch (step.kind) {
    case "run":
      return `run: ${step.argv.join(" ")}`;
    case "stage-target":
      return `stage ${step.target} -> ${step.to}`;
    case "copy-target":
      return `install ${step.target} -> ${step.to}`;
    case "symlink-target":
      return `symlink ${step.target} -> ${step.to}`;
    case "link-skills":
      return `link each skill under ${step.from} into ${step.to}`;
    case "hint":
      return `hint: ${step.text}`;
    case "stage-marketplace":
      return `stage ${step.target} marketplace -> ${step.to}`;
  }
}

function spawnArgv(argv, ctx) {
  const [bin, ...args] = argv;
  const file = which(bin, ctx);
  if (!file) {
    return { ok: false, detail: `${bin} not found on PATH` };
  }
  const result = spawnSync(file, args, {
    stdio: "inherit",
    env: ctx.env,
    shell: ctx.platform === "win32" && /\.(cmd|bat)$/i.test(file),
  });
  if (result.error) return { ok: false, detail: result.error.message };
  return result.status === 0
    ? { ok: true }
    : { ok: false, detail: `exit ${result.status ?? result.signal}` };
}

export function executeStep(step, ctx) {
  const pkgRoot = ctx.pkgRoot ?? ROOT;
  try {
    switch (step.kind) {
      case "run":
        return spawnArgv(step.argv, ctx);
      case "stage-target": {
        const res = stageTargetToDir(step.target, step.to, pkgRoot);
        return { ok: true, detail: `${res.source} at ${res.dir}` };
      }
      case "copy-target": {
        stageTargetToDir(step.target, step.to, pkgRoot);
        return { ok: true, detail: `installed to ${step.to}` };
      }
      case "stage-marketplace": {
        const pluginDir = join(step.to, "plugins", "pstack");
        const res = stageTargetToDir(step.target, pluginDir, pkgRoot);
        const manifest = {
          name: "pstack-all",
          owner: { name: "qiwihui" },
          plugins: [{ name: "pstack", source: "./plugins/pstack", description: PLUGIN_DESCRIPTION }],
        };
        const manifestPath = join(step.to, ".codebuddy-plugin", "marketplace.json");
        mkdirSync(dirname(manifestPath), { recursive: true });
        writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
        return { ok: true, detail: `${res.source} at ${pluginDir}` };
      }
      case "hint":
        return { ok: true, detail: step.text };
      case "symlink-target": {
        const { dir: srcDir } = ensureTargetDir(step.target, ctx.stageBase, pkgRoot);
        mkdirSync(dirname(step.to), { recursive: true });
        if (entryExists(step.to)) {
          const stat = lstatSync(step.to);
          if (stat.isSymbolicLink() && readlinkSync(step.to) === srcDir) {
            return { ok: true, skipped: true, detail: `${step.to} already symlinked` };
          }
          rmSync(step.to, { recursive: true, force: true });
        }
        symlinkSync(srcDir, step.to, ctx.platform === "win32" ? "junction" : "dir");
        return { ok: true, detail: `symlinked ${step.to} -> ${srcDir}` };
      }
      case "link-skills": {
        mkdirSync(step.to, { recursive: true });
        const names = readdirSync(step.from, { withFileTypes: true })
          .filter((e) => e.isDirectory())
          .map((e) => e.name)
          .sort();
        const kept = [];
        let linked = 0;
        let updated = 0;
        for (const name of names) {
          const src = join(step.from, name);
          const dest = join(step.to, name);
          if (entryExists(dest)) {
            if (lstatSync(dest).isSymbolicLink()) {
              const target = readlinkSync(dest);
              if (target === src) {
                kept.push(name);
                continue;
              }
              if (target.startsWith(step.stageRoot)) {
                unlinkSync(dest);
                symlinkSync(src, dest, ctx.platform === "win32" ? "junction" : "dir");
                updated += 1;
                continue;
              }
            }
            kept.push(name);
            continue;
          }
          symlinkSync(src, dest, ctx.platform === "win32" ? "junction" : "dir");
          linked += 1;
        }
        return {
          ok: true,
          skipped: linked === 0 && updated === 0,
          detail: `${linked} linked, ${updated} updated, ${kept.length} already present`,
        };
      }
    }
  } catch (error) {
    return { ok: false, detail: error.message };
  }
  return { ok: false, detail: `unknown step kind: ${step.kind}` };
}
