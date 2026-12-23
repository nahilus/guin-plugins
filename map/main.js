// A map of records. `lookup` finds each record's place (its lat/lon fields, or its address
// looked up with OpenStreetMap's Nominatim, kept in the store so each is looked up once);
// `render` places the pins on OpenStreetMap's tiles, which the service fetches.

const TILE = 256;
const UA = { "User-Agent": "Guin map plug-in (https://github.com/nahilus/guin)" };

function columnOf(columns, names) {
  for (const n of names) {
    const i = columns.indexOf(n);
    if (i >= 0) return i;
  }
  return -1;
}

// Web Mercator: a place as world pixels at a zoom.
function world(lat, lon, z) {
  const s = TILE * Math.pow(2, z);
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * s,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s,
  };
}

export default {
  elements: {
    map: {
      lookup(ctx, input) {
        const d = input.data[0];
        if (!d || d.error) return [];
        const lat = columnOf(d.columns, ["lat", "latitude"]);
        const lon = columnOf(d.columns, ["lon", "lng", "longitude"]);
        const where = columnOf(d.columns, [input.options.field || "address", "address", "location", "place"]);
        const pins = [];
        let asked = 0;
        d.rows.forEach((row, i) => {
          const pin = { id: String(d.ids[i]), label: String(row[0] ?? "") };
          if (lat >= 0 && lon >= 0 && typeof row[lat] === "number" && typeof row[lon] === "number") {
            pins.push(Object.assign(pin, { lat: row[lat], lon: row[lon] }));
            return;
          }
          const q = String((where >= 0 ? row[where] : row[0]) || "").trim();
          if (!q) return;
          let found = ctx.store.get("geo:" + q);
          if (found === undefined || found === null) {
            if (asked >= 15) return; // the rest next time: Nominatim asks for one search a second
            asked++;
            const r = ctx.http.get("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(q), { headers: UA });
            const hit = r.ok ? r.json()[0] : null;
            found = hit ? { lat: Number(hit.lat), lon: Number(hit.lon) } : false;
            ctx.store.set("geo:" + q, found);
          }
          if (found) pins.push(Object.assign(pin, found));
        });
        return pins;
      },

      render(input) {
        const cell = input.cell_px;
        const wc = Math.min(32, input.max.w);
        const hc = Math.min(20, input.max.h);
        const W = wc * cell;
        const H = hc * cell;
        const pins = input.lookup || [];
        const parts = [];
        if (!pins.length) {
          const t = input.measure("No places found", "small");
          parts.push({ kind: "box", x: 0, y: 0, w: W, h: H, fill: "panel" });
          parts.push({ kind: "text", x: (W - t.w) / 2, y: (H - t.h) / 2, text: "No places found", size: "small", color: "faint" });
          return { w: wc, h: hc, parts };
        }
        // The zoom that fits every pin, with a margin.
        let z = input.options.zoom ? Math.max(1, Math.min(17, Math.round(input.options.zoom))) : 15;
        if (!input.options.zoom) {
          for (; z > 1; z--) {
            const ps = pins.map((p) => world(p.lat, p.lon, z));
            const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y);
            if (Math.max(...xs) - Math.min(...xs) <= W - 48 && Math.max(...ys) - Math.min(...ys) <= H - 48) break;
          }
        }
        const ps = pins.map((p) => world(p.lat, p.lon, z));
        const cx = (Math.max(...ps.map((p) => p.x)) + Math.min(...ps.map((p) => p.x))) / 2;
        const cy = (Math.max(...ps.map((p) => p.y)) + Math.min(...ps.map((p) => p.y))) / 2;
        const left = cx - W / 2, top = cy - H / 2;
        const n = Math.pow(2, z);
        for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + H) / TILE); ty++) {
          if (ty < 0 || ty >= n) continue;
          for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + W) / TILE); tx++) {
            const wrapped = ((tx % n) + n) % n;
            parts.push({
              kind: "image",
              url: `https://tile.openstreetmap.org/${z}/${wrapped}/${ty}.png`,
              x: Math.round(tx * TILE - left), y: Math.round(ty * TILE - top), w: TILE, h: TILE,
            });
          }
        }
        pins.forEach((p, i) => {
          const x = Math.round(ps[i].x - left), y = Math.round(ps[i].y - top);
          parts.push({ kind: "circle", id: p.id, label: p.label, x, y, r: 7, fill: "accent", stroke: "canvas", width: 2 });
          const t = input.measure(p.label, "small");
          parts.push({ kind: "box", x: x + 10, y: y - t.h / 2 - 2, w: t.w + 8, h: t.h + 4, fill: "panel" });
          parts.push({ kind: "text", x: x + 14, y: y - t.h / 2, text: p.label, size: "small", color: "text" });
        });
        const credit = "© OpenStreetMap contributors";
        const c = input.measure(credit, "small");
        parts.push({ kind: "box", x: W - c.w - 8, y: H - c.h - 4, w: c.w + 8, h: c.h + 4, fill: "panel" });
        parts.push({ kind: "text", x: W - c.w - 4, y: H - c.h - 2, text: credit, size: "small", color: "faint" });
        return { w: wc, h: hc, parts };
      },
    },
  },
};
