import { execFileSync } from "node:child_process";
import { platform, arch } from "node:process";
const host = (platform === "darwin" ? "macos" : platform) + "-" + arch;
const targets = {
  "linux-x64": "x86_64-unknown-linux-gnu",
  "linux-arm64": "aarch64-unknown-linux-gnu",
  "macos-arm64": "aarch64-apple-darwin",
  "macos-x64": "x86_64-apple-darwin",
};
const selected = process.argv[2] ?? host;
if (selected === "--list") {
  console.log(Object.keys(targets).join("\n"));
  process.exit(0);
}
if (!Object.hasOwn(targets, selected) || host !== selected)
  throw Error("Use a matching native runner. This host is " + host);
execFileSync(
  "pnpm",
  [
    "tauri",
    "build",
    "--no-bundle",
    "--target",
    targets[selected],
    "--",
    "--locked",
  ],
  { stdio: "inherit" },
);
const dir = "src-tauri/target/" + targets[selected] + "/release";
execFileSync("mkdir", ["-p", "dist-native"]);
execFileSync("tar", [
  "-czf",
  "dist-native/bsnotes.tar.gz",
  "-C",
  dir,
  "bsnotes",
]);
console.log("Wrote dist-native/bsnotes.tar.gz");
