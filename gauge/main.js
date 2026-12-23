// A half-circle dial. Angles are degrees clockwise from 12 o'clock, so the dial runs from
// -90 (9 o'clock) to 90 (3 o'clock).

function first(data) {
  for (const d of data) {
    if (d.error) continue;
    for (const row of d.rows || []) for (const v of row) if (typeof v === "number") return { value: v, column: null };
  }
  return null;
}

export default {
  elements: {
    gauge: {
      render(input) {
        const { min, max, unit } = input.options;
        const found = first(input.data);
        const label = input.options.label || (input.data[0] && input.data[0].columns && input.data[0].columns[0]) || "";
        const cell = input.cell_px;
        const w = 10 * cell;
        const r = w / 2 - 8;
        const cx = w / 2;
        const cy = r + 8;
        const parts = [{ kind: "wedge", x: cx, y: cy, r, inner: r * 0.72, start: -90, end: 90, fill: "line" }];
        let text = "–";
        if (found) {
          const share = Math.max(0, Math.min(1, (found.value - min) / ((max - min) || 1)));
          if (share > 0) parts.push({ kind: "wedge", x: cx, y: cy, r, inner: r * 0.72, start: -90, end: -90 + 180 * share, fill: "accent" });
          // A word ("servos", "kg") after a space, a sign ("%", "°") without one.
          text = (Math.round(found.value * 10) / 10) + (/^[A-Za-z]/.test(unit || "") ? " " : "") + (unit || "");
        }
        const big = input.measure(text, "title");
        parts.push({ kind: "text", x: cx - big.w / 2, y: cy - big.h, text, size: "title", color: "text" });
        let h = cy + 4;
        if (label) {
          const l = input.measure(label, "small", w);
          parts.push({ kind: "text", x: cx - l.w / 2, y: h, text: l.lines[0], size: "small", color: "faint" });
          h += l.h;
        }
        return { w: 10, h: Math.ceil(h / cell), parts };
      },
    },
  },
};
