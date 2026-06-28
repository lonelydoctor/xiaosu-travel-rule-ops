import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredFiles = [
  "README.md",
  ".env.example",
  ".gitignore",
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "app/verify/page.tsx",
  "scripts/check-live-demo.mjs"
];
const requiredIgnorePatterns = [
  ".env.local",
  "node_modules/",
  ".next/",
  ".vercel/",
  ".playwright-mcp/",
  "outputs/",
  "artifacts/",
  "*.tsbuildinfo"
];
const ignoredDirs = new Set([".git", ".next", ".vercel", ".playwright-mcp", "node_modules", "outputs", "artifacts"]);
const ignoredFiles = new Set([".env", ".env.local"]);
const scannedExtensions = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".ts",
  ".tsx",
  ".txt",
  ".yaml",
  ".yml"
]);
const secretPatterns = [
  /(?:api[_-]?key|token|secret|password)[^\S\r\n]*[:=][^\S\r\n]*["']?[A-Za-z0-9_\-]{16,}/i,
  /\bsk-[A-Za-z0-9_\-]{20,}\b/,
  /\bghp_[A-Za-z0-9_]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/
];

function fail(message) {
  console.error(`pre-submit check failed: ${message}`);
  process.exit(1);
}

function rel(filePath) {
  return path.relative(root, filePath) || ".";
}

function run(command, args) {
  console.log(`\n> ${[command, ...args].join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32"
  });
  if (result.status !== 0) {
    fail(`${command} ${args.join(" ")} exited with ${result.status ?? "unknown status"}`);
  }
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry);
    const relative = rel(fullPath);
    if (ignoredFiles.has(relative)) continue;
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      if (!ignoredDirs.has(entry)) walk(fullPath, files);
      continue;
    }
    if (scannedExtensions.has(path.extname(entry))) files.push(fullPath);
  }
  return files;
}

for (const file of requiredFiles) {
  if (!existsSync(path.join(root, file))) fail(`required file is missing: ${file}`);
}

const gitignore = readFileSync(path.join(root, ".gitignore"), "utf8");
for (const pattern of requiredIgnorePatterns) {
  if (!gitignore.includes(pattern)) fail(`.gitignore is missing ${pattern}`);
}

for (const file of walk(root)) {
  const text = readFileSync(file, "utf8");
  for (const pattern of secretPatterns) {
    if (pattern.test(text)) fail(`possible secret in ${rel(file)}`);
  }
}

console.log("Repository file checks passed.");
run("npm", ["run", "typecheck"]);
run("npm", ["test"]);
run("npm", ["run", "build"]);
console.log("\nPre-submit checks passed.");
