import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { main } from "../lib/cli.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(ROOT, "bin", "pstack-all.mjs");

function runCli(args, envOverrides = {}) {
  return execFileSync(process.execPath, [BIN, ...args], {
    env: {
      PATH: process.env.PATH,
      ...envOverrides,
    },
    encoding: "utf8",
  });
}

test("CLI supports --help, --version, --list, and rejects unknown id", () => {
  const help = runCli(["--help"]);
  assert.match(help, /Usage: pstack-all/);
  assert.match(help, /--only/);

  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.equal(runCli(["--version"]).trim(), pkg.version);

  const list = runCli(["--list"], { PATH: "" });
  assert.match(list, /\[ \] agy/);
  assert.match(list, /\[ \] claude/);
  assert.match(list, /\[ \] codex/);
  assert.match(list, /\[ \] copilot/);
  assert.match(list, /\[ \] skills/);

  assert.throws(() => runCli(["--only", "nonexistent", "--yes"]), (err) => err.status === 2);
});

test("CLI --dry-run plans steps without modifying filesystem", () => {
  const home = mkdtempSync(join(tmpdir(), "pstack-cli-dry-"));
  try {
    const out = runCli(["--only", "agy,skills", "--dry-run"], {
      HOME: home,
      XDG_DATA_HOME: join(home, "xdg"),
      PATH: "",
    });
    assert.match(out, /dry run/);
    assert.match(out, /install antigravity/);
    assert.match(out, /link each skill/);
    assert.equal(existsSync(join(home, ".gemini")), false);
    assert.equal(existsSync(join(home, ".agents")), false);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("CLI installs agy and skills into isolated HOME idempotently and resolves symlinked adapter", () => {
  const home = mkdtempSync(join(tmpdir(), "pstack-cli-install-"));
  const xdg = join(home, ".local", "share");
  try {
    const customSkillDir = join(home, ".agents", "skills", "custom-user-skill");
    mkdirSync(customSkillDir, { recursive: true });
    writeFileSync(join(customSkillDir, "SKILL.md"), "# custom\n");

    const first = runCli(["--only", "agy,skills", "--yes"], {
      HOME: home,
      XDG_DATA_HOME: xdg,
      PATH: "",
    });
    assert.match(first, /60 linked, 0 updated, 0 already present/);

    const agyRoot = join(home, ".gemini", "config", "plugins", "pstack");
    assert.equal(existsSync(join(agyRoot, "hooks.json")), true);
    assert.equal(existsSync(join(agyRoot, "agents")), false);

    const linkedPoteto = join(home, ".agents", "skills", "poteto-mode");
    assert.equal(lstatSync(linkedPoteto).isSymbolicLink(), true);
    assert.equal(existsSync(join(linkedPoteto, "references", "skills-adapter.md")), true);
    assert.equal(existsSync(join(customSkillDir, "SKILL.md")), true);

    const second = runCli(["--only", "agy,skills", "--yes"], {
      HOME: home,
      XDG_DATA_HOME: xdg,
      PATH: "",
    });
    assert.match(second, /0 linked, 0 updated, 60 already present/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("CLI supports --workspace install and npm-mode on-the-fly rendering without prebuilt harness/", async () => {
  const home = mkdtempSync(join(tmpdir(), "pstack-cli-ws-"));
  const ws = join(home, "repo");
  const emptyPkgRoot = join(home, "npm-pkg");
  const npmHome = join(home, "npm-home");
  mkdirSync(ws, { recursive: true });
  mkdirSync(emptyPkgRoot, { recursive: true });
  mkdirSync(npmHome, { recursive: true });
  try {
    runCli(["--only", "agy", "--workspace", ws, "--yes"], {
      HOME: home,
      XDG_DATA_HOME: join(home, "xdg"),
      PATH: "",
    });
    const wsPlugin = join(ws, ".agents", "plugins", "pstack");
    assert.equal(existsSync(join(wsPlugin, ".antigravity-plugin", "plugin.json")), true);
    assert.equal(existsSync(join(wsPlugin, "hooks.json")), true);
    assert.equal(existsSync(join(wsPlugin, "agents")), false);

    const code = await main(["--only", "agy,skills", "--yes"], {
      home: npmHome,
      env: { HOME: npmHome, XDG_DATA_HOME: join(npmHome, ".local", "share"), PATH: "" },
      pkgRoot: emptyPkgRoot,
      isTTY: false,
      log: () => {},
      errLog: () => {},
    });
    assert.equal(code, 0);

    const renderedAgy = join(npmHome, ".gemini", "config", "plugins", "pstack");
    assert.equal(existsSync(join(renderedAgy, "hooks.json")), true);
    assert.equal(existsSync(join(renderedAgy, "agents")), false);
    assert.equal(
      existsSync(join(npmHome, ".agents", "skills", "poteto-mode", "references", "skills-adapter.md")),
      true,
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
