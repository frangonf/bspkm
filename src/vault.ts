import { invoke } from "@tauri-apps/api/core";

export type Note = { text: string; revision: string };
export type Listing = { paths: string[]; skipped: number };
export type Vault = {
  name: string;
  initial: Listing;
  list: () => Promise<Listing>;
  read: (path: string) => Promise<Note>;
  save: (path: string, text: string, expected: string | null) => Promise<Note>;
};

export async function chooseVault(): Promise<Vault | null> {
  const folder = await invoke<({ id: number; name: string } & Listing) | null>(
    "choose_vault",
  );
  if (!folder) return null;
  const { id, name, paths, skipped } = folder;
  return {
    name,
    initial: { paths, skipped },
    list: () => invoke("list_notes", { id }),
    read: (path) => invoke("read_note", { id, path }),
    save: (path, text, expected) =>
      invoke("save_note", { id, path, text, expected }),
  };
}

// A separate in-memory adapter keeps a browser preview independent of desktop permissions.
export function memoryVault(name: string, seed: Record<string, string>): Vault {
  let seq = 0;
  const note = (text: string) => ({ text, revision: String(++seq) });
  const files = new Map(
    Object.entries(seed).map(([path, text]) => [path, note(text)]),
  );
  const listing = () => ({ paths: [...files.keys()].sort(), skipped: 0 });
  return {
    name,
    initial: listing(),
    list: async () => listing(),
    read: async (path) => {
      const found = files.get(path);
      if (!found) throw Error("File not found.");
      return { ...found };
    },
    save: async (path, text, expected) => {
      if ((files.get(path)?.revision ?? null) !== expected)
        throw Error(
          expected === null
            ? "Name already in use."
            : "Changed. Save a copy or reload.",
        );
      const next = note(text);
      files.set(path, next);
      return { ...next };
    },
  };
}
