import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("GitHub tags and npm packages select the same release channel", (context) => {
  const dir = mkdtempSync(join(tmpdir(), "verso-channel-"));
  context.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [version, channel] of [
    ["1.2.3", "latest"],
    ["1.2.3+build-rc.1", "latest"],
    ["1.2.3-alpha.0", "alpha"],
    ["1.2.3-beta.2", "beta"],
    ["1.2.3-rc", "rc"],
    ["1.2.3-rc+build.1", "rc"],
    ["1.2.3-canary.1", "next"],
    ["1.2.3-0", "next"],
  ]) {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "sample", version }));
    const npm = execFileSync(
      process.execPath,
      ["scripts/publish-npm-packages.mts", "--dry-run", dir],
      { encoding: "utf8" },
    );
    assert.ok(npm.trim().endsWith(`with dist-tag ${channel}`), npm);
    const github = execFileSync(process.execPath, ["scripts/release-channel.mts", `v${version}`], {
      encoding: "utf8",
    });
    assert.equal(github.trim(), channel, version);
  }
});
