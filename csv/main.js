// The rows of .csv files: the first line is the header, separators are commas (or
// semicolons, or tabs, whichever the header has most of), and quotes work as in RFC 4180.

export function rows(text) {
  const head = text.split(/\r?\n/, 1)[0];
  const sep = [",", ";", "\t"].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const out = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      out.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); out.push(row); }
  return out.filter((r) => r.some((c) => c.trim() !== ""));
}

export default {
  collections: {
    rows: {
      sync(ctx) {
        const out = [];
        for (const f of ctx.files.list()) {
          if (!/\.csv$/i.test(f.path)) continue;
          const file = f.path.replace(/\.csv$/i, "");
          const [header, ...body] = rows(ctx.files.read(f.path));
          if (!header) continue;
          body.forEach((r, i) => {
            const cells = header
              .map((h, j) => [h.trim() || "column " + (j + 1), (r[j] || "").trim()])
              .filter(([, v]) => v !== "")
              .map(([h, v]) => h + ": " + v)
              .join(" · ");
            out.push({ key: file + "|" + (i + 2), file, line: i + 2, cells });
          });
          if (out.length > 10000) throw new Error("over 10,000 rows: choose a folder with fewer");
        }
        return out;
      },
    },
  },
};
