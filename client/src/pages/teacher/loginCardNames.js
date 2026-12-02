// The names a teacher types for new login cards (FND-011): one child per line, an age after a
// comma or a tab if they like ("Mira, 6"). Blank lines are skipped. The server checks again.
//   parseNames("Mira, 6\nTom") -> [{ name: "Mira", age: 6 }, { name: "Tom", age: null }]
export function parseNames(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const m = line.match(/^(.*?)[,;\t]\s*(\d{1,2})\s*$/);
      if (m && m[1].trim()) return { name: m[1].trim().replace(/\s+/g, " "), age: Number(m[2]) };
      return { name: line.replace(/[,;\t]+$/, "").trim().replace(/\s+/g, " "), age: null };
    });
}
