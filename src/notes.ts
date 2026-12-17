export function newPath(value: string) {
  const name = value.trim();
  if (
    name
      .split("/")
      .some(
        (part) =>
          !part.trim() ||
          part.startsWith(".") ||
          part.includes("\\") ||
          part.includes(":") ||
          /\p{Cc}/u.test(part),
      )
  )
    throw Error("Use a visible name in an existing folder.");
  return /\.md$/i.test(name) ? name : name + ".md";
}
export function filterPaths(paths: string[], query: string) {
  const key = query.trim().toLowerCase();
  return paths.filter((path) => path.toLowerCase().includes(key));
}
export function title(path: string) {
  return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}
// Names that differ only by case or Unicode form collide on some filesystems and in wiki links.
export function pathKey(path: string) {
  return path.replace(/\.md$/i, "").normalize("NFC").toLowerCase();
}
