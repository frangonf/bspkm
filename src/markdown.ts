export function counts(text: string) {
  return {
    words: text.match(/\S+/gu)?.length ?? 0,
    characters: [...text].length,
  };
}
export function lineClass(line: string) {
  if (/^#\s/.test(line)) return "title";
  if (/^#{2,6}\s/.test(line)) return "heading";
  if (/^>\s/.test(line)) return "quote";
  return "";
}
