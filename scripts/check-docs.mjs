#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];

function checkRelativeLinks(fileRel) {
  const md = readFileSync(join(ROOT, fileRel), "utf8");
  for (const [, href] of md.matchAll(/\]\((\.\/[^)#?\s]+)(?:[#?][^)]*)?\)/g)) {
    const clean = href.replace(/\/$/, "");
    if (!existsSync(join(ROOT, clean))) {
      problems.push(`${fileRel} has broken relative link: ${href}`);
    }
  }
}

for (const doc of ["README.md", "README.zh-CN.md"]) {
  if (!existsSync(join(ROOT, doc))) {
    problems.push(`Missing ${doc}`);
  } else {
    checkRelativeLinks(doc);
  }
}

const MARKETPLACES = [
  ".cursor-plugin/marketplace.json",
  ".claude-plugin/marketplace.json",
  ".agents/plugins/marketplace.json",
  ".github/plugin/marketplace.json",
  ".codebuddy-plugin/marketplace.json",
];

for (const m of MARKETPLACES) {
  const full = join(ROOT, m);
  if (!existsSync(full)) {
    problems.push(`Missing marketplace manifest: ${m}`);
    continue;
  }
  try {
    const data = JSON.parse(readFileSync(full, "utf8"));
    for (const p of data.plugins ?? []) {
      const src = typeof p.source === "string" ? p.source : p.source?.path;
      if (!src || !existsSync(join(ROOT, src))) {
        problems.push(`${m} references missing plugin source: ${String(src)}`);
      }
    }
  } catch (err) {
    problems.push(`${m} is not valid JSON: ${err.message}`);
  }
}

const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const pstackPlugin = JSON.parse(readFileSync(join(ROOT, "pstack", "plugin.json"), "utf8"));
if (pkg.version !== pstackPlugin.version) {
  problems.push(`package.json version (${pkg.version}) != pstack/plugin.json version (${pstackPlugin.version})`);
}

const skillsDir = join(ROOT, "pstack", "skills");
const onDiskSkills = readdirSync(skillsDir)
  .filter((name) => existsSync(join(skillsDir, name, "SKILL.md")))
  .sort();
const principleSkills = onDiskSkills.filter((n) => n.startsWith("principle-"));
const workflowSkills = onDiskSkills.filter((n) => !n.startsWith("principle-"));

const zhReadme = readFileSync(join(ROOT, "README.zh-CN.md"), "utf8");
const listedSkills = new Set(
  [...zhReadme.matchAll(/\]\(\.\/pstack\/skills\/([^/]+)\/SKILL\.md\)/g)].map((m) => m[1]),
);

for (const name of onDiskSkills) {
  if (!listedSkills.has(name)) {
    problems.push(`README.zh-CN.md is missing skill row for ${name}`);
  }
}
for (const name of listedSkills) {
  if (!onDiskSkills.includes(name)) {
    problems.push(`README.zh-CN.md lists removed or unknown skill: ${name}`);
  }
}

const expectedSummary = `共包含 **${onDiskSkills.length} 个 skills**（${workflowSkills.length} 个工作流/工具类 skill + ${principleSkills.length} 个工程原则类 skill）`;
if (!zhReadme.includes(expectedSummary)) {
  problems.push(`README.zh-CN.md skill counts do not match expected "${expectedSummary}"`);
}
if (!zhReadme.includes(`<summary>工作流与工具类 Skills（${workflowSkills.length} 个）</summary>`)) {
  problems.push(`README.zh-CN.md workflow summary count mismatch (expected ${workflowSkills.length})`);
}
if (!zhReadme.includes(`<summary>工程原则类 Skills（${principleSkills.length} 个`)) {
  problems.push(`README.zh-CN.md principle summary count mismatch (expected ${principleSkills.length})`);
}

if (problems.length > 0) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}

console.log(
  `Docs check passed: ${onDiskSkills.length} skills (${workflowSkills.length} workflow + ${principleSkills.length} principle), ${MARKETPLACES.length} marketplaces, v${pkg.version}`,
);
