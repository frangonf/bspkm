import { expect, test } from "vitest";
import { wikiTargets, resolver, scanBacklinks } from "./links";
import { memoryVault } from "./vault";

test("extracts aliases and headings, skips embeds, code, escaped syntax and local anchors", () => {
  const text = [
    "[[A#Heading|label]], [[Folder/B.md]], [[A]], [[#here]]",
    "![[image.png]] \\[[literal]]",
    "`[[inline]]` and [[Visible]]",
    "```ts",
    "[[example]]",
    "```",
    "",
    "    [[another example]]",
  ].join("\n");
  expect(wikiTargets(text)).toEqual(["A", "Folder/B.md", "Visible"]);
});
test("prefers local notes, preserves ambiguous results, accepts explicit vault paths", () => {
  const resolve = resolver([
    "One/A.md",
    "Two/A.md",
    "Two/Chloé.MD",
    "Two/B.md",
  ]);
  expect(resolve("One/source.md", "A")).toEqual(["One/A.md"]);
  expect(resolve("Index.md", "A")).toEqual(["One/A.md", "Two/A.md"]);
  expect(resolve("One/source.md", "two/a.md")).toEqual(["Two/A.md"]);
  expect(resolve("Index.md", "Chloe\u0301")).toEqual(["Two/Chloé.MD"]);
  expect(resolve("Index.md", "../B")).toEqual([]);
});
test("backlinks skip self, unreadable sources and ambiguous names", async () => {
  const vault = memoryVault("example", {
    "x/a.md": "[[a]]",
    "y/a.md": "",
    "x/source.md": "[[A#Header]]",
    "index.md": "[[a]]",
    "z/index.md": "[[x/a|one]]",
  });
  const paths = [...vault.initial.paths, "gone.md"];
  expect(
    await scanBacklinks(
      vault,
      paths,
      "x/a.md",
      resolver(paths),
      new AbortController().signal,
    ),
  ).toEqual({ incoming: ["x/source.md", "z/index.md"], skipped: 1 });
});
test("stops a scan when the dialog is closed", async () => {
  const vault = memoryVault("example", {
    "a.md": "",
    "b.md": "[[a]]",
    "c.md": "[[a]]",
  });
  const controller = new AbortController();
  const read = vault.read;
  let calls = 0;
  vault.read = async (path) => {
    calls++;
    controller.abort();
    return read(path);
  };
  await scanBacklinks(
    vault,
    vault.initial.paths,
    "a.md",
    resolver(vault.initial.paths),
    controller.signal,
  );
  expect(calls).toBe(1);
});
