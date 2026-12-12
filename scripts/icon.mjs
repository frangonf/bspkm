// Deterministic RGBA app mark. No native image tools required.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
const word = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
function chunk(type, data = Buffer.alloc(0)) {
  const content = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([word(data.length), content, word(crc32(content))]);
}
const size = 128,
  buffer = Buffer.alloc(size * (4 * size + 1));
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const d = Math.hypot(
      Math.max(0, Math.abs(x - 63.5) - 36),
      Math.max(0, Math.abs(y - 63.5) - 36),
    );
    if (d > 27.5) continue;
    const paper = x >= 32 && x < 96 && y >= 26 && y < 102;
    const line =
      (x >= 41 && x < 46 && paper) ||
      (x >= 55 && x < 85 && y >= 45 && y < 51) ||
      (x >= 55 && x < 79 && y >= 60 && y < 66);
    buffer.set(
      paper && !line ? [255, 249, 230, 255] : [35, 92, 76, 255],
      y * (4 * size + 1) + 4 * x + 1,
    );
  }
mkdirSync("src-tauri/icons", { recursive: true });
writeFileSync(
  "src-tauri/icons/icon.png",
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk(
      "IHDR",
      Buffer.concat([word(size), word(size), Buffer.from([8, 6, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(buffer)),
    chunk("IEND"),
  ]),
);
