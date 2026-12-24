import { strict as assert } from "node:assert";
import { execFileSync, execSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

test("packed CLI forwards arguments and exit codes and diagnoses missing platform packages", (context) => {
  const consumer = mkdtempSync(join(tmpdir(), "verso-consumer-"));
  context.after(() => rmSync(consumer, { recursive: true, force: true }));
  writeFileSync(join(consumer, "package.json"), '{"private":true}');
  const wrapper = resolve(import.meta.dirname, "../..");
  const repo = resolve(wrapper, "../..");
  const executable = join(consumer, "node_modules/@amamo/verso/bin/verso.js");
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [executable, ...args], { cwd: consumer, encoding: "utf8" });
  const output = process.platform === "win32" ? '"%VERSO_TARBALL%"' : '"$VERSO_TARBALL"';
  execSync(`pnpm pack --out ${output}`, {
    cwd: wrapper,
    env: { ...process.env, VERSO_TARBALL: join(consumer, "wrapper.tgz") },
  });
  const install =
    "npm install --offline --no-audit --no-fund --ignore-scripts --omit=optional --no-package-lock ./wrapper.tgz";
  execSync(install, { cwd: consumer });
  const manifest = JSON.parse(readFileSync(join(wrapper, "package.json"), "utf8")) as {
    version: string;
  };
  assert.equal(run("--", "--tool-version").stdout.trim(), manifest.version);
  const missing = run("--help");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Could not find Verso platform binary/);

  const host = `verso-${process.platform}-${process.arch}`;
  const packageDir = join(consumer, "platform");
  mkdirSync(packageDir);
  copyFileSync(join(repo, "packages", host, "package.json"), join(packageDir, "package.json"));
  const build = execFileSync(
    "cargo",
    ["build", "--locked", "--bin", "verso", "--message-format=json"],
    { cwd: repo, encoding: "utf8" },
  );
  const binary = build
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { executable?: string })
    .find((entry) => entry.executable)?.executable;
  assert.ok(binary, "Cargo did not produce an executable");
  execFileSync(
    process.execPath,
    ["scripts/copy-binary-to-platform-package.mts", packageDir, binary],
    { cwd: repo },
  );
  execSync("pnpm pack --out ../platform.tgz", { cwd: packageDir });
  execSync(`${install} ./platform.tgz`, { cwd: consumer });
  const help = run("--", "--help");
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--dry-run/);
  const invalid = run("--", "--invalid-verso-option");
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /--invalid-verso-option/);
});
