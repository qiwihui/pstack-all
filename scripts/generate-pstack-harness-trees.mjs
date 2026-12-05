#!/usr/bin/env node

import { checkOnDisk, COMMAND, TARGETS, writeAllToDisk } from "../lib/harness.mjs";

const isCheck = process.argv.includes("--check");
const result = isCheck ? checkOnDisk() : writeAllToDisk();

for (const problem of result.problems) console.log(`FAIL ${problem}`);
if (result.problems.length > 0) process.exit(1);

for (const link of result.dangling) console.log(`FAIL ${link}`);
if (result.dangling.length > 0) process.exit(1);

if (isCheck) {
  for (const path of result.drifted.slice(0, 20)) console.log(`harness/pstack/${path}`);
  if (result.drifted.length > 0) {
    console.log(`harness/pstack is out of date. Run \`${COMMAND}\` and commit the result.`);
    process.exit(1);
  }
  console.log("harness/pstack is up to date.");
} else {
  const wrapped = [...result.ctx.classes.values()].filter(({ wrap }) => wrap).length;
  const targetNames = TARGETS.map((t) => t.name).join(", ");
  console.log(`${result.ctx.skills.length} skills, ${wrapped} SKILL.md files with adapter line (${targetNames})`);
}
