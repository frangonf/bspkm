// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { App } from "./App";

// Browser smoke tests exercise CodeMirror itself. Keep focus and navigation tests independent of layout.
vi.mock("./Editor", () => ({
  Editor: ({
    initial,
    onChange,
  }: {
    initial: string;
    onChange: (text: string) => void;
  }) => (
    <div className="editor">
      <textarea
        className="cm-content"
        defaultValue={initial}
        onInput={(e) => onChange(e.currentTarget.value)}
      />
    </div>
  ),
}));

test("opening from search consumes Enter, restores editor focus and protects edits", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // jsdom exposes the element but lacks the native dialog methods.
  const proto = HTMLDialogElement.prototype;
  const old = Object.getOwnPropertyDescriptors(proto);
  proto.close = function () {
    this.open = false;
  };
  proto.showModal = function () {
    this.open = true;
  };
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  const editor = () => el.querySelector("textarea")!;
  try {
    await act(async () => root.render(<App />));
    const find = el.querySelector("aside input") as HTMLInputElement;
    find.focus();
    const enter = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    await act(async () => {
      find.dispatchEvent(enter);
    });
    expect(enter.defaultPrevented).toBe(true);
    expect(editor().value).toContain("# Bird list");
    expect(document.activeElement).toBe(editor());
    await act(async () => {
      editor().value = "draft";
      editor().dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      el.querySelector<HTMLButtonElement>(
        'nav button[title="Morning walk.md"]',
      )!.click();
    });
    expect(el.querySelector("dialog")?.open).toBe(true);
    await act(async () => {
      el.querySelector<HTMLButtonElement>(
        "dialog button[type=button]",
      )!.click();
    });
    expect(editor().value).toBe("draft");
    expect(document.activeElement).toBe(editor());
    await act(async () => {
      el.querySelector<HTMLButtonElement>('button[aria-label="Save"]')!.click();
    });
    expect(el.querySelector("[role=status]")?.textContent).toContain(
      "In memory",
    );
  } finally {
    await act(async () => root.unmount());
    el.remove();
    for (const key of ["close", "showModal"] as const) {
      Reflect.deleteProperty(proto, key);
      if (old[key]) Object.defineProperty(proto, key, old[key]);
    }
    vi.unstubAllGlobals();
  }
});
