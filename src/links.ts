import { markdownLanguage } from "@codemirror/lang-markdown";
import type { Vault } from "./vault";

const ignored = new Set([
  "CodeBlock",
  "FencedCode",
  "InlineCode",
  "HTMLBlock",
  "Comment",
  "Escape",
]);
export function wikiTargets(text: string): string[] {
  if (!text.includes("[[")) return [];
  const ranges: { from: number; to: number }[] = [];
  markdownLanguage.parser.parse(text).iterate({
    enter(node) {
      if (ignored.has(node.name)) {
        ranges.push({ from: node.from, to: node.to });
        return false;
      }
    },
  });
  const targets = new Set<string>();
  let i = 0;
  for (const match of text.matchAll(/(?<!!)\[\[([^[\]\r\n]+)\]\]/gu)) {
    const start = match.index;
    while (i < ranges.length && ranges[i]!.to <= start) i++;
    if (i < ranges.length && ranges[i]!.from < start + match[0].length)
      continue;
    const dest = match[1]!.split(/[|#]/, 1)[0]?.trim();
    if (dest) targets.add(dest);
  }
  return [...targets];
}

const key = (path: string) =>
  path.replace(/\.md$/i, "").normalize("NFC").toLowerCase();
export function resolver(paths: string[]) {
  const byPath = new Map<string, string[]>(),
    byTitle = new Map<string, string[]>();
  function add(map: Map<string, string[]>, id: string, path: string) {
    const existing = map.get(id);
    if (existing) existing.push(path);
    else map.set(id, [path]);
  }
  for (const path of paths) {
    add(byPath, key(path), path);
    add(byTitle, key(path.slice(path.lastIndexOf("/") + 1)), path);
  }
  return (from: string, target: string): string[] => {
    const name = key(target);
    if (name.includes("/")) return byPath.get(name) ?? [];
    const parent = from.slice(0, from.lastIndexOf("/") + 1);
    return byPath.get(key(parent + target)) ?? byTitle.get(name) ?? [];
  };
}

export async function scanBacklinks(
  vault: Vault,
  paths: string[],
  current: string,
  resolve: ReturnType<typeof resolver>,
  signal: AbortSignal,
) {
  const incoming: string[] = [];
  let skipped = 0;
  for (const from of paths) {
    if (signal.aborted) break;
    if (from === current) continue;
    let text;
    try {
      text = (await vault.read(from)).text;
    } catch {
      skipped++;
      continue;
    }
    if (signal.aborted) break;
    if (
      wikiTargets(text).some((dest) => {
        const matches = resolve(from, dest);
        return matches.length === 1 && matches[0] === current;
      })
    )
      incoming.push(from);
  }
  return { incoming, skipped };
}
