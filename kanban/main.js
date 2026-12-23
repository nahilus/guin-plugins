// A kanban board: one column per distinct value of a field, in the order they first appear,
// with the records as cards. Each card is a target (its record's id), so a click on one is
// activity like a list item's: `clicked x1:4 "Call the dentist"`.

const CARD = 168;   // px wide
const GAP = 12;
const PAD = 8;

export default {
  elements: {
    kanban: {
      render(input) {
        const d = input.data[0];
        if (!d || d.error || !d.columns.length) {
          const m = input.measure(d && d.error ? d.error : "No records", "small", 240);
          return { w: Math.ceil((m.w + 16) / input.cell_px), h: Math.ceil((m.h + 16) / input.cell_px),
            parts: [{ kind: "text", x: 8, y: 8, text: m.lines.join("\n"), size: "small", color: "faint" }] };
        }
        const col = Math.max(0, d.columns.indexOf(input.options.by || d.columns[1] || d.columns[0]));
        const groups = new Map();
        d.rows.forEach((row, i) => {
          const v = row[col] === null || row[col] === "" ? "(none)" : String(row[col]);
          if (!groups.has(v)) groups.set(v, []);
          groups.get(v).push({ id: d.ids[i], text: String(row[0] ?? "") });
        });
        const parts = [];
        let x = 0;
        let bottom = 0;
        for (const [value, cards] of groups) {
          const head = input.measure(`${value} · ${cards.length}`, "small", CARD);
          parts.push({ kind: "text", x: x + 2, y: 0, text: head.lines[0], size: "small", color: "faint" });
          let y = head.h + 6;
          for (const c of cards) {
            const t = input.measure(c.text, "body", CARD - 2 * PAD);
            const h = t.h + 2 * PAD;
            parts.push({ kind: "box", id: String(c.id), label: c.text, x, y, w: CARD, h, fill: "panel" });
            parts.push({ kind: "text", x: x + PAD, y: y + PAD, text: t.lines.join("\n"), size: "body", color: "text" });
            y += h + GAP / 2;
          }
          bottom = Math.max(bottom, y);
          x += CARD + GAP;
        }
        return { w: Math.ceil((x - GAP) / input.cell_px), h: Math.ceil(bottom / input.cell_px), parts };
      },
    },
  },
};
