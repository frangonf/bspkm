import { it, expect } from "vitest";
import { counts, lineClass } from "./markdown";
it("counts Unicode code points and whitespace-separated words", () => {
  expect(counts("A 💡\nβ")).toEqual({ words: 3, characters: 5 });
  expect(counts("")).toEqual({ words: 0, characters: 0 });
});
it("distinguishes headings, tags and quotations", () => {
  expect(lineClass("# Notes")).toBe("title");
  expect(lineClass("## Draft")).toBe("heading");
  expect(lineClass("#project")).toBe("");
  expect(lineClass("> Outside")).toBe("quote");
});
