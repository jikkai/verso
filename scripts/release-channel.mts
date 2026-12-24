import semver from "semver";

export function releaseChannel(version: string): string {
  const parsed = semver.parse(version);
  if (parsed === null) {
    throw new Error(`Invalid release version: ${version}`);
  }

  const [channel] = parsed.prerelease;
  if (channel === undefined) {
    return "latest";
  }

  return channel === "alpha" || channel === "beta" || channel === "rc" ? channel : "next";
}

if (import.meta.main) {
  console.log(releaseChannel(process.argv[2]));
}
