import { expect, test } from "vitest";
import { filterPaths, newPath, pathKey, title } from "./notes";

test("new notes use a visible relative path and keep an explicit extension", () => {
  expect(newPath("  Morning light ")).toBe("Morning light.md");
  expect(newPath("Birds/Wren.MD")).toBe("Birds/Wren.MD");
  for (const name of [
    "",
    "/a",
    "../escape",
    "A/../B",
    ".obsidian/x",
    "A//B",
    "A\\B",
    ".md",
    "A/",
    "A/\nB",
    "A:",
  ]) {
    expect(() => newPath(name)).toThrow();
  }
});
test("find notes by folder or title, with accents and extension handled", () => {
  const files = ["Árbol.md", "Idea.md", "Walking/Field guide.MD"];
  expect(filterPaths(files, " ÁRBOL ")).toEqual(["Árbol.md"]);
  expect(filterPaths(files, "walk")).toEqual(["Walking/Field guide.MD"]);
  expect(filterPaths(files, "    ")).toEqual(files);
  expect(title(files[2]!)).toBe("Field guide");
});
test("names that differ only by case or Unicode form share a key", () => {
  expect(pathKey("Walks/IDEA.MD")).toBe(pathKey("walks/Idea.md"));
  expect(pathKey("\u00c1rbol.md")).toBe(pathKey("a\u0301rbol.md"));
  expect(pathKey("A/Idea.md")).not.toBe(pathKey("B/Idea.md"));
});
