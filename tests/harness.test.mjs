import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { checkOnDisk, validateAll, writeTargetToDir } from "../lib/harness.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("validateAll reports zero problems across all targets and skills", () => {
  const res = validateAll();
  assert.deepEqual(res.problems, []);
  assert.equal(res.skills.length, 60);
});

test("checkOnDisk reports zero dangling links and zero drift", () => {
  const res = checkOnDisk();
  assert.deepEqual(res.problems, []);
  assert.deepEqual(res.dangling, []);
  assert.deepEqual(res.drifted, []);
});

test("antigravity and codex omit agents/ and bundle references/agents/", () => {
  for (const target of ["antigravity", "codex"]) {
    const dir = join(ROOT, "harness", "pstack", target);
    assert.equal(existsSync(join(dir, "agents")), false, `${target} must omit top-level agents/`);
    assert.equal(existsSync(join(dir, "references", "agents", "poteto-agent.md")), true);
    assert.equal(existsSync(join(dir, "references", "agents", "comment-sicko.md")), true);
  }
});

test("claude-code and copilot retain native agents/", () => {
  for (const target of ["claude-code", "copilot"]) {
    const dir = join(ROOT, "harness", "pstack", target);
    assert.equal(existsSync(join(dir, "agents", "poteto-agent.md")), true);
    assert.equal(existsSync(join(dir, "agents", "comment-sicko.md")), true);
  }
});

test("skills target places adapter and agents inside skills/poteto-mode/references/", () => {
  const base = join(ROOT, "harness", "pstack", "skills");
  const potetoSkill = readFileSync(join(base, "skills", "poteto-mode", "SKILL.md"), "utf8");
  const howSkill = readFileSync(join(base, "skills", "how", "SKILL.md"), "utf8");

  assert.match(potetoSkill, /\(\.\/references\/skills-adapter\.md\)/);
  assert.match(howSkill, /\(\.\.\/poteto-mode\/references\/skills-adapter\.md\)/);
  assert.equal(existsSync(join(base, "skills", "poteto-mode", "references", "skills-adapter.md")), true);
  assert.equal(
    existsSync(join(base, "skills", "poteto-mode", "references", "agents", "comment-sicko.md")),
    true,
  );
  assert.equal(existsSync(join(base, "agents")), false);
});

test("writeTargetToDir renders complete antigravity bundle on the fly for npm usage", () => {
  const temp = mkdtempSync(join(tmpdir(), "pstack-render-test-"));
  try {
    writeTargetToDir("antigravity", temp);
    assert.equal(existsSync(join(temp, ".antigravity-plugin", "plugin.json")), true);
    assert.equal(existsSync(join(temp, "hooks.json")), true);
    assert.equal(existsSync(join(temp, "hooks", "session-start.sh")), true);
    assert.equal(existsSync(join(temp, "references", "agents", "comment-sicko.md")), true);
    assert.equal(existsSync(join(temp, "agents")), false);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
