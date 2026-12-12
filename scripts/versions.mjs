import { readFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const pkg = JSON.parse(read("package.json"));
const rust = read("src-tauri/Cargo.lock").match(
  /name = "tauri"\s+version = "([^"]+)"/,
)?.[1];
const versions = [
  rust,
  pkg.dependencies["@tauri-apps/api"],
  pkg.devDependencies["@tauri-apps/cli"],
];
if (
  !rust ||
  versions.some(
    (v) =>
      !v ||
      v.split(".").slice(0, 2).join(".") !==
        rust.split(".").slice(0, 2).join("."),
  )
)
  throw Error(
    "Tauri crate, API and CLI must use matching major and minor versions",
  );
if (
  !read("mise.toml").includes(
    'pnpm = "' + pkg.packageManager.split("@")[1] + '"',
  )
)
  throw Error("Align mise and packageManager pnpm versions");
