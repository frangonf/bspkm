import { expect, test } from "vitest";
import { memoryVault } from "./vault";

test("preview requires an exact revision for every existing note", async () => {
  const vault = memoryVault("Example", { "Welcome.md": "A" });
  const old = await vault.read("Welcome.md");
  await vault.save("Welcome.md", "B", old.revision);
  await expect(vault.save("Welcome.md", "A", old.revision)).rejects.toThrow(
    "Changed",
  );
  await expect(vault.save("Welcome.md", "A", null)).rejects.toThrow("Name");
  expect((await vault.read("Welcome.md")).text).toBe("B");
});

test("preview writes are isolated to one folder", async () => {
  const a = memoryVault("Example", {}),
    b = memoryVault("Example", {});
  await a.save("Idea.md", "Hello", null);
  expect((await a.list()).paths).toEqual(["Idea.md"]);
  expect((await b.list()).paths).toEqual([]);
  await expect(b.read("Idea.md")).rejects.toThrow();
});
