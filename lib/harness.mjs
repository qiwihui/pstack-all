import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const PSTACK = join(ROOT, "pstack");
export const SKILLS = join(PSTACK, "skills");
export const OUT = join(ROOT, "harness", "pstack");
export const GUIDE = "docs/guide";
export const COMMAND = "node scripts/generate-pstack-harness-trees.mjs";
export const GITHUB = "https://github.com/cursor/plugins";
export const LINK = /\]\(([^)\s]+)\)/g;

export const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: "`environment: \"cloud\"`", re: /environment: "(cloud|local)"/ },
  { key: "cloud_base_branch", re: /cloud_base_branch/ },
  { key: "`run_in_background: true`", re: /run_in_background/ },
  { key: "`resume`", re: /`resume`/ },
  { key: "`file_attachments`", re: /file_attachments/ },
  { key: "claude-", re: /\bclaude-[a-z]+-\d/ },
  { key: "grok-", re: /\bgrok-\d/ },
  { key: "gpt-", re: /\bgpt-\d/ },
  { key: "inherit-parent", re: /inherit-parent/ },
  { key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
  { key: ".cursor/skills/", re: /\.cursor\/skills/ },
  { key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
  { key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
  {
    key: "Cursor-only features",
    re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/,
  },
];
export const ROUTE_KEY = "Run another pstack skill";
export const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const REPO_URL = "https://github.com/qiwihui/pstack-all";

function buildAntigravityManifest(baseManifest) {
  const manifest = {
    $schema: "https://antigravity.google/schemas/v1/plugin.json",
    name: baseManifest.name,
    displayName: baseManifest.displayName ?? baseManifest.name,
    version: baseManifest.version,
    description: baseManifest.description,
    logo: "assets/logo.png",
    suggestedPrompts: ["/setup-pstack", "/poteto-mode", "/poteto-help"],
  };
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

function buildCodexManifest(baseManifest) {
  const manifest = {
    name: baseManifest.name,
    version: baseManifest.version,
    description: baseManifest.description,
    author: baseManifest.author ?? { name: "Lauren Tan" },
    homepage: REPO_URL,
    repository: REPO_URL,
    license: baseManifest.license ?? "MIT",
    keywords: baseManifest.keywords ?? [],
    skills: "./skills/",
    hooks: "./hooks/codex-hooks.json",
    interface: {
      displayName: "pstack",
      shortDescription: "Rigorous, parallelizable agent workflows: go deep first, write less, verify everything",
      category: "Developer Tools",
      capabilities: ["Interactive", "Read", "Write"],
      defaultPrompt: ["/setup-pstack", "/poteto-mode"],
      logo: "./assets/logo.png",
    },
  };
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

function buildCopilotManifest(baseManifest) {
  const manifest = {
    name: baseManifest.name,
    displayName: "pstack",
    version: baseManifest.version,
    description: baseManifest.description,
    author: baseManifest.author ?? { name: "Lauren Tan" },
    homepage: REPO_URL,
    repository: REPO_URL,
    license: baseManifest.license ?? "MIT",
    keywords: baseManifest.keywords ?? [],
    skills: "./skills/",
    agents: "./agents/",
    hooks: "hooks/copilot-hooks.json",
  };
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

function buildCodeBuddyManifest(baseManifest) {
  const manifest = {
    name: baseManifest.name,
    displayName: "pstack",
    version: baseManifest.version,
    description: baseManifest.description,
    author: baseManifest.author ?? { name: "Lauren Tan" },
    homepage: REPO_URL,
    repository: REPO_URL,
    license: baseManifest.license ?? "MIT",
    keywords: baseManifest.keywords ?? [],
    skills: "./skills/",
    hooks: "./hooks/hooks.json",
  };
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`);
}

function transformReferenceAgent(relPath, content, { pluginDirs, manifestFile, adapterDoc }) {
  const normalized = content.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return normalized;

  const [, rawFrontmatter, rawBody] = match;
  const fmLines = rawFrontmatter
    .split("\n")
    .filter((line) => !/^(is_background|model|subagent|mainAgent):/.test(line));

  let body = rawBody;
  if (relPath === "agents/poteto-agent.md") {
    body = body
      .replace(
        /search `~\/\.cursor\/plugins\/` for a file whose path ends in `skills\/poteto-mode\/SKILL\.md`\. If more than one file matches, use the copy whose `\.cursor-plugin\/plugin\.json` has the highest `version`\./,
        `search ${pluginDirs} for a file whose path ends in \`skills/poteto-mode/SKILL.md\`. If more than one file matches, use the copy whose ${manifestFile} has the highest \`version\`. Also read the ${adapterDoc} once per session.`,
      )
      .replace(/every Task spawn/g, "every subagent spawn");
  }

  return `---\n${fmLines.join("\n")}\n---\n${body}`;
}

function transformAntigravityAgent(relPath, content) {
  return transformReferenceAgent(relPath, content, {
    pluginDirs: "`~/.gemini/config/plugins/` and `.agents/plugins/`",
    manifestFile: "`.antigravity-plugin/plugin.json` or `plugin.json`",
    adapterDoc: "sibling `docs/harness/antigravity.md` adapter",
  });
}

function transformCodexAgent(relPath, content) {
  return transformReferenceAgent(relPath, content, {
    pluginDirs: "`${CODEX_HOME:-~/.codex}/plugins/` and `.agents/plugins/`",
    manifestFile: "`.codex-plugin/plugin.json` or `plugin.json`",
    adapterDoc: "sibling `docs/harness/codex.md` adapter",
  });
}

function transformCopilotAgent(relPath, content) {
  return transformReferenceAgent(relPath, content, {
    pluginDirs: "`${COPILOT_HOME:-~/.copilot}/installed-plugins/` and `.github/plugins/`",
    manifestFile: "`.github/plugin/plugin.json` or `plugin.json`",
    adapterDoc: "sibling `docs/harness/copilot.md` adapter",
  });
}

function transformCodeBuddyAgent(relPath, content) {
  return transformReferenceAgent(relPath, content, {
    pluginDirs: "`~/.codebuddy/plugins/` and `.codebuddy/plugins/`",
    manifestFile: "`.codebuddy-plugin/plugin.json` or `plugin.json`",
    adapterDoc: "sibling `docs/harness/codebuddy.md` adapter",
  });
}

function transformSkillsAgent(relPath, content) {
  return transformReferenceAgent(relPath, content, {
    pluginDirs: "`~/.agents/skills/` and `.agents/skills/`",
    manifestFile: "upstream `pstack` metadata",
    adapterDoc: "sibling `references/skills-adapter.md` adapter",
  });
}

const HOOKS_SRC = join(ROOT, "hooks");

export const TARGETS = [
  {
    name: "claude-code",
    displayName: "Claude Code",
    adapterSource: join(PSTACK, "docs", "harness", "claude-code.md"),
    adapterDest: "docs/harness/claude-code.md",
    agentMode: "native",
    manifests: ["plugin.json", ".claude-plugin/plugin.json"],
    includeLogo: false,
    includeGuideAndReadme: true,
    transformAgent: null,
    buildManifest: (baseManifest) => Buffer.from(`${JSON.stringify(baseManifest, null, 2)}\n`),
    hooksConfig: {
      path: "hooks/hooks.json",
      data: {
        hooks: {
          SessionStart: [
            {
              matcher: "startup|resume|clear|compact",
              hooks: [
                {
                  type: "command",
                  command: '"${CLAUDE_PLUGIN_ROOT}/hooks/session-start.sh" claude',
                  statusMessage: "Loading pstack routing",
                },
              ],
            },
          ],
        },
      },
    },
    hookFiles: ["session-start.sh", "read-sheet.sh", "session-start-context.md"],
  },
  {
    name: "antigravity",
    displayName: "Antigravity",
    adapterSource: join(ROOT, "adapters", "antigravity.md"),
    adapterDest: "docs/harness/antigravity.md",
    agentMode: "reference",
    agentDir: "references/agents",
    manifests: ["plugin.json", ".antigravity-plugin/plugin.json"],
    includeLogo: true,
    includeGuideAndReadme: true,
    transformAgent: transformAntigravityAgent,
    buildManifest: buildAntigravityManifest,
    hooksConfig: {
      path: "hooks.json",
      data: {
        "pstack-routing": {
          SessionStart: [
            {
              type: "command",
              command: "./hooks/session-start.sh agy",
            },
          ],
        },
      },
    },
    hookFiles: [
      "session-start.sh",
      "read-sheet.sh",
      "json.awk",
      "sheet.awk",
      "agy-context.awk",
      "session-start-agy.md",
      "session-start-agy-sheet.md",
      "session-start-agy-ignored.md",
    ],
  },
  {
    name: "codex",
    displayName: "Codex",
    adapterSource: join(ROOT, "adapters", "codex.md"),
    adapterDest: "docs/harness/codex.md",
    agentMode: "reference",
    agentDir: "references/agents",
    manifests: ["plugin.json", ".codex-plugin/plugin.json"],
    includeLogo: true,
    includeGuideAndReadme: true,
    transformAgent: transformCodexAgent,
    buildManifest: buildCodexManifest,
    hooksConfig: {
      path: "hooks/codex-hooks.json",
      data: {
        hooks: {
          SessionStart: [
            {
              matcher: "startup|resume|clear|compact|fork",
              hooks: [
                {
                  type: "command",
                  command: '"${CLAUDE_PLUGIN_ROOT}/hooks/session-start.sh" codex',
                  commandWindows:
                    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${CLAUDE_PLUGIN_ROOT}/hooks/session-start.ps1" codex',
                  statusMessage: "Loading pstack routing",
                },
              ],
            },
          ],
        },
      },
    },
    hookFiles: ["session-start.sh", "session-start.ps1", "read-sheet.sh", "session-start-context.md"],
  },
  {
    name: "copilot",
    displayName: "GitHub Copilot",
    adapterSource: join(ROOT, "adapters", "copilot.md"),
    adapterDest: "docs/harness/copilot.md",
    agentMode: "native",
    manifests: ["plugin.json", ".github/plugin/plugin.json"],
    includeLogo: true,
    includeGuideAndReadme: true,
    transformAgent: transformCopilotAgent,
    buildManifest: buildCopilotManifest,
    hooksConfig: {
      path: "hooks/copilot-hooks.json",
      data: {
        hooks: {
          SessionStart: [
            {
              matcher: "startup|resume|clear|compact",
              hooks: [
                {
                  type: "command",
                  command: 'sh "${COPILOT_PLUGIN_ROOT}/hooks/session-start.sh" copilot',
                  powershell:
                    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$env:COPILOT_PLUGIN_ROOT/hooks/session-start.ps1" copilot',
                },
              ],
            },
          ],
        },
      },
    },
    hookFiles: [
      "session-start.sh",
      "session-start.ps1",
      "read-sheet.sh",
      "json.awk",
      "sheet.awk",
      "copilot-context.awk",
      "session-start-context.md",
      "session-start-copilot.md",
      "session-start-copilot-sheet.md",
      "session-start-copilot-setup.md",
    ],
  },
  {
    name: "codebuddy",
    displayName: "CodeBuddy",
    adapterSource: join(ROOT, "adapters", "codebuddy.md"),
    adapterDest: "docs/harness/codebuddy.md",
    agentMode: "native",
    manifests: ["plugin.json", ".codebuddy-plugin/plugin.json"],
    includeLogo: true,
    includeGuideAndReadme: true,
    transformAgent: transformCodeBuddyAgent,
    buildManifest: buildCodeBuddyManifest,
    hooksConfig: {
      path: "hooks/hooks.json",
      data: {
        hooks: {
          SessionStart: [
            {
              matcher: "startup|resume|clear|compact",
              hooks: [
                {
                  type: "command",
                  command: 'node "${CODEBUDDY_PLUGIN_ROOT}/hooks/session-start.mjs"',
                },
              ],
            },
          ],
        },
      },
    },
    hookFiles: ["session-start.mjs", "session-start-context.md", "session-start-codebuddy.md"],
  },
  {
    name: "skills",
    displayName: "Shared Skills",
    adapterSource: join(ROOT, "adapters", "skills.md"),
    adapterDest: "skills/poteto-mode/references/skills-adapter.md",
    agentMode: "reference",
    agentDir: "skills/poteto-mode/references/agents",
    manifests: [],
    includeLogo: false,
    includeGuideAndReadme: false,
    transformAgent: transformSkillsAgent,
    buildManifest: null,
    hooksConfig: null,
    hookFiles: [],
  },
];

export const README = `# pstack harness trees

This folder is generated from \`pstack/\` and \`adapters/*.md\`. Do not edit it by hand.

- Cursor uses \`pstack/\` directly.
- Claude Code installs \`claude-code/\`.
- Antigravity installs \`antigravity/\`.
- Codex installs \`codex/\`.
- GitHub Copilot installs \`copilot/\`.
- CodeBuddy installs \`codebuddy/\`.
- Shared \`~/.agents/skills/\` harnesses (Gemini CLI, DeepSeek Harness, Prime Agent, skills-only Codex) link \`skills/skills/*\`.

Each harness tree leaves out Cursor-only directories such as \`pstack/automations\`. A relative link to a pstack file that a tree leaves out points at that file on GitHub \`main\` instead.

After syncing \`pstack/\` or editing \`adapters/*.md\`, run \`${COMMAND}\` from the repository root and commit the result.
`;

export function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function file(path) {
  return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

function classify(skill, skills) {
  const dir = join(SKILLS, skill);
  const others = skills.filter((name) => name !== skill).join("|");
  const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
  const linksToSkill = (line, name) => line.includes(`(../${name}/`);
  const namesBareSkill = (line) =>
    [...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
  const usesCursorNames = new Set();
  for (const path of walk(dir).filter((p) => p.endsWith(".md"))) {
    const text = readFileSync(path, "utf8");
    for (const term of TERMS) if (term.re.test(text)) usesCursorNames.add(term.key);
    if (text.split("\n").some(namesBareSkill)) usesCursorNames.add(ROUTE_KEY);
  }
  const text = readFileSync(join(dir, "SKILL.md"), "utf8");
  const wrap = usesCursorNames.size > 0 && /^# /m.test(text);
  return { usesCursorNames, wrap };
}

export function validateAll() {
  if (!existsSync(SKILLS)) {
    return {
      skills: [],
      classes: new Map(),
      problems: ["pstack/skills does not exist. Run `node scripts/sync-pstack.mjs` first."],
    };
  }

  const skills = readdirSync(SKILLS).filter((name) => existsSync(join(SKILLS, name, "SKILL.md")));
  const classes = new Map(skills.map((skill) => [skill, classify(skill, skills)]));
  const problems = [];
  const users = new Map();

  for (const [skill, { usesCursorNames, wrap }] of classes) {
    if (usesCursorNames.size > 0 && !wrap) problems.push(`skills/${skill}/SKILL.md uses Cursor names but has no H1`);
    for (const key of usesCursorNames) users.set(key, [...(users.get(key) ?? []), skill]);
    const frontmatter =
      readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8")
        .replace(/\r\n/g, "\n")
        .match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const name = frontmatter.match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
    if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
    if (!SKILL_NAME.test(skill) || skill.length > 64) {
      problems.push(`skills/${skill} is not lowercase words joined by hyphens, at most 64 characters`);
    }
  }

  for (const target of TARGETS) {
    if (!existsSync(target.adapterSource)) {
      problems.push(`${target.displayName} adapter is missing at ${relative(ROOT, target.adapterSource)}`);
      continue;
    }
    const adapter = readFileSync(target.adapterSource, "utf8");
    for (const [key, using] of users) {
      if (!adapter.includes(key)) {
        problems.push(`${target.displayName} adapter has no row for ${key}, used by ${using.join(", ")}`);
      }
    }
  }

  return { skills, classes, problems };
}

function resolve(from, href) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
  const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
  return existsSync(join(PSTACK, path)) ? path : undefined;
}

function resolveRelativeTarget(from, href) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) return undefined;
  return posix.join(posix.dirname(from), target).replace(/\/$/, "");
}

function has(files, path) {
  return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

export function renderTarget(targetOrName, context = null) {
  const target = typeof targetOrName === "string" ? TARGETS.find((t) => t.name === targetOrName) : targetOrName;
  if (!target) throw new Error(`Unknown harness target: ${String(targetOrName)}`);

  const ctx = context ?? validateAll();
  if (ctx.problems.length > 0) {
    throw new Error(`Validation failed:\n${ctx.problems.join("\n")}`);
  }

  const baseManifest = JSON.parse(readFileSync(join(PSTACK, "plugin.json"), "utf8"));
  const copies = [...walk(SKILLS)];
  if (target.includeGuideAndReadme) {
    copies.push(...walk(join(PSTACK, GUIDE)), join(PSTACK, "README.md"));
  }

  const files = new Map(copies.map((path) => [relative(PSTACK, path).replace(/\\/g, "/"), file(path)]));
  files.set(target.adapterDest, file(target.adapterSource));

  const agentsRoot = join(PSTACK, "agents");
  for (const agentPath of walk(agentsRoot)) {
    const origRel = relative(PSTACK, agentPath).replace(/\\/g, "/");
    const subRel = relative(agentsRoot, agentPath).replace(/\\/g, "/");
    const destRel = target.agentMode === "reference" ? posix.join(target.agentDir, subRel) : origRel;
    let entry = file(agentPath);
    if (target.transformAgent) {
      entry = {
        bytes: Buffer.from(target.transformAgent(origRel, entry.bytes.toString("utf8"))),
        executable: entry.executable,
      };
    }
    files.set(destRel, entry);
  }

  if (target.includeLogo && existsSync(join(PSTACK, "assets", "logo.png"))) {
    files.set("assets/logo.png", file(join(PSTACK, "assets", "logo.png")));
  }

  for (const [skill, { wrap }] of ctx.classes) {
    if (!wrap) continue;
    const path = `skills/${skill}/SKILL.md`;
    let adapterHref = posix.relative(posix.dirname(path), target.adapterDest);
    if (!adapterHref.startsWith(".")) adapterHref = `./${adapterHref}`;
    const line =
      `In ${target.displayName}, read [the ${target.displayName} adapter](${adapterHref}) once per session before you follow this skill. ` +
      `It maps the Cursor names in pstack skills to ${target.displayName}.`;
    const text = files.get(path).bytes.toString("utf8").replace(/\r\n/g, "\n");
    files.get(path).bytes = Buffer.from(text.replace(/^(# .*?)\n+/m, `$1\n\n${line}\n\n`));
  }

  files.set("LICENSE", file(join(PSTACK, "LICENSE")));
  if (target.buildManifest && target.manifests.length > 0) {
    const manifestBytes = target.buildManifest(baseManifest);
    for (const manifest of target.manifests) {
      files.set(manifest, { bytes: manifestBytes, executable: false });
    }
  }

  if (target.hooksConfig) {
    files.set(target.hooksConfig.path, {
      bytes: Buffer.from(`${JSON.stringify(target.hooksConfig.data, null, 2)}\n`),
      executable: false,
    });
  }
  for (const hookFile of target.hookFiles ?? []) {
    const srcPath = join(HOOKS_SRC, hookFile);
    const entry = file(srcPath);
    files.set(`hooks/${hookFile}`, {
      bytes: entry.bytes,
      executable: hookFile.endsWith(".sh") || entry.executable,
    });
  }

  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8").replace(/\r\n/g, "\n").replace(LINK, (link, href) => {
      const resolved = resolve(path, href);
      if (!resolved || resolved.split("/")[0] === ".." || has(files, resolved)) return link;
      if (target.agentMode === "reference" && resolved.startsWith("agents/")) {
        const refAgent = posix.join(target.agentDir, resolved.slice("agents/".length));
        if (has(files, refAgent)) {
          let relHref = posix.relative(posix.dirname(path), refAgent);
          if (!relHref.startsWith(".")) relHref = `./${relHref}`;
          return `](${relHref}${href.slice(href.search(/[#?]|$/))})`;
        }
      }
      const kind = statSync(join(PSTACK, resolved)).isDirectory() ? "tree" : "blob";
      return `](${GITHUB}/${kind}/main/pstack/${resolved}${href.slice(href.search(/[#?]|$/))})`;
    });
    entry.bytes = Buffer.from(text);
  }

  const dangling = [];
  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
      const resolved = resolve(path, href);
      if (resolved && !has(files, resolved)) {
        dangling.push(`harness/pstack/${target.name}/${path} links to ${href}, which is not in the tree`);
        continue;
      }
      const relTarget = resolveRelativeTarget(path, href);
      if (
        relTarget &&
        (relTarget === target.adapterDest ||
          (target.agentDir && relTarget.startsWith(`${target.agentDir}/`))) &&
        !has(files, relTarget)
      ) {
        dangling.push(`harness/pstack/${target.name}/${path} links to ${href}, which is missing from the tree`);
      }
    }
  }
  if (dangling.length > 0) {
    throw new Error(dangling.join("\n"));
  }

  return files;
}

export function renderAll() {
  const ctx = validateAll();
  if (ctx.problems.length > 0) {
    return { ctx, rendered: new Map(), problems: ctx.problems, dangling: [] };
  }

  const rendered = new Map([["README.md", { bytes: Buffer.from(README), executable: false }]]);
  const dangling = [];

  for (const target of TARGETS) {
    try {
      const files = renderTarget(target, ctx);
      for (const [path, entry] of files) {
        rendered.set(`${target.name}/${path}`, entry);
      }
    } catch (err) {
      dangling.push(...err.message.split("\n"));
    }
  }

  return { ctx, rendered, problems: [], dangling };
}

export function writeFilesMap(files, destDir) {
  rmSync(destDir, { recursive: true, force: true });
  for (const [path, { bytes, executable }] of files) {
    const outPath = join(destDir, path);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, bytes);
    chmodSync(outPath, executable ? 0o755 : 0o644);
  }
}

export function writeTargetToDir(targetName, destDir) {
  const files = renderTarget(targetName);
  writeFilesMap(files, destDir);
  return files;
}

export function writeAllToDisk() {
  const result = renderAll();
  if (result.problems.length > 0 || result.dangling.length > 0) {
    return result;
  }
  writeFilesMap(result.rendered, OUT);
  return result;
}

// A checkout with core.autocrlf=true rewrites text files to CRLF, so compare
// content modulo line endings.
const sameContent = (a, b) =>
  a.equals(b) ||
  a.toString("latin1").replace(/\r\n/g, "\n") === b.toString("latin1").replace(/\r\n/g, "\n");

export function checkOnDisk() {
  const result = renderAll();
  if (result.problems.length > 0 || result.dangling.length > 0) {
    return { ...result, drifted: [] };
  }
  const onDisk = new Map(
    existsSync(OUT) ? walk(OUT).map((p) => [relative(OUT, p).replace(/\\/g, "/"), file(p)]) : [],
  );
  const drifted = [...new Set([...result.rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [result.rendered.get(path), onDisk.get(path)];
    if (!want || !have) return true;
    if (!sameContent(want.bytes, have.bytes)) return true;
    // Windows cannot persist the executable bit, so compare content only there.
    return process.platform !== "win32" && want.executable !== have.executable;
  });
  return { ...result, drifted };
}
