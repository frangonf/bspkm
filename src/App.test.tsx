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

vi.mock("./vault", async (original) => {
  const real = await original<typeof import("./vault")>();
  return {
    ...real,
    memoryVault: (...args: Parameters<typeof real.memoryVault>) => {
      const vault = real.memoryVault(...args);
      return {
        ...vault,
        list: async () => ({ ...(await vault.list()), skipped: 1 }),
      };
    },
  };
});

async function mounted(check: (el: HTMLElement) => Promise<void>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  // jsdom exposes the element but lacks the native dialog methods.
  const proto = HTMLDialogElement.prototype;
  const old = Object.getOwnPropertyDescriptors(proto);
  proto.close = function () {
    this.open = false;
  };
  // Match older WebViews, which reject a dialog that is already open.
  proto.showModal = function () {
    if (this.open) throw new DOMException("Already open", "InvalidStateError");
    this.open = true;
  };
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  try {
    await act(async () => root.render(<App />));
    await check(el);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    for (const key of ["close", "showModal"] as const) {
      Reflect.deleteProperty(proto, key);
      if (old[key]) Object.defineProperty(proto, key, old[key]);
    }
    vi.unstubAllGlobals();
  }
}

test("opening from search consumes Enter, restores editor focus and protects edits", async () => {
  await mounted(async (el) => {
    const editor = () => el.querySelector("textarea")!;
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
  });
});

test("replacing the discard prompt keeps the app alive and rejects a name that differs by case", async () => {
  await mounted(async (el) => {
    const press = (selector: string) =>
      act(async () => el.querySelector<HTMLButtonElement>(selector)!.click());
    const editor = el.querySelector("textarea")!;
    await act(async () => {
      editor.value = "draft";
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press(".tools .create");
    expect(el.querySelector("dialog h2")?.textContent).toContain("Discard");
    await press("dialog .create");
    expect(el.querySelector("dialog h2")?.textContent).toBe("New note");
    expect(el.querySelector("dialog")?.open).toBe(true);
    const name = el.querySelector<HTMLInputElement>("dialog input")!;
    await act(async () => {
      // Bypass React's value tracking so the input event is seen as a change.
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(name, "bird LIST");
      name.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press("dialog .create");
    expect(el.querySelector("dialog")?.open).toBe(true);
    expect(el.querySelector("dialog p")?.textContent).toBe(
      "Choose a different name.",
    );
    expect(name.value).toBe("bird LIST");
  });
});

test("reload reports entries that could not be read", async () => {
  await mounted(async (el) => {
    await act(async () =>
      el
        .querySelector<HTMLButtonElement>('button[aria-label="Reload"]')!
        .click(),
    );
    expect(el.querySelector("[role=alert]")?.textContent).toContain(
      "Skipped 1 unreadable item.",
    );
    expect(el.querySelectorAll("nav button")).toHaveLength(4);
  });
});
