// Weather from Open-Meteo (no key needed). The place comes from the reference's filter
// ($weather_forecast[place="New York"]), else the `place` setting.

const CODES = [
  [0, "Clear"], [1, "Mostly clear"], [2, "Partly cloudy"], [3, "Cloudy"], [45, "Fog"], [48, "Fog"],
  [51, "Light drizzle"], [53, "Drizzle"], [55, "Heavy drizzle"], [56, "Freezing drizzle"], [57, "Freezing drizzle"],
  [61, "Light rain"], [63, "Rain"], [65, "Heavy rain"], [66, "Freezing rain"], [67, "Freezing rain"],
  [71, "Light snow"], [73, "Snow"], [75, "Heavy snow"], [77, "Snow grains"],
  [80, "Showers"], [81, "Showers"], [82, "Heavy showers"], [85, "Snow showers"], [86, "Snow showers"],
  [95, "Thunderstorms"], [96, "Thunderstorms with hail"], [99, "Thunderstorms with hail"],
];
const SUMMARY = new Map(CODES);

function placeOf(ctx) {
  const filter = (ctx.query && ctx.query.filter) || [];
  const cond = filter.find((c) => c.field === "place" && c.op === "=" && c.values.length === 1);
  const place = cond ? cond.values[0] : ctx.settings.place;
  if (!place) throw new Error('name a place: $weather_forecast[place="New York"]');
  return place;
}

function where(ctx, place) {
  const known = ctx.store.get("place:" + place);
  if (known) return known;
  const r = ctx.http.get("https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&name=" + encodeURIComponent(place));
  if (!r.ok) throw new Error("the place search answered " + r.status);
  const found = (r.json().results || [])[0];
  if (!found) throw new Error(`there's no place called ${place}`);
  const spot = { lat: found.latitude, lon: found.longitude };
  ctx.store.set("place:" + place, spot);
  return spot;
}

export default {
  collections: {
    forecast: {
      sync(ctx) {
        const place = placeOf(ctx);
        const { lat, lon } = where(ctx, place);
        const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto";
        const r = ctx.http.get(url);
        if (!r.ok) throw new Error("the forecast answered " + r.status);
        const d = r.json().daily;
        const rows = d.time.map((day, i) => ({
          key: place + "|" + day,
          place,
          date: day,
          summary: SUMMARY.get(d.weather_code[i]) || "Unknown",
          high: Math.round(d.temperature_2m_max[i]),
          low: Math.round(d.temperature_2m_min[i]),
          rain: d.precipitation_probability_max[i],
        }));
        // Keep this place's days to what the forecast says now; other places' rows stay.
        const before = ctx.store.get("days:" + place) || [];
        const keys = rows.map((row) => row.key);
        ctx.store.set("days:" + place, keys);
        return { upsert: rows, remove: before.filter((k) => !keys.includes(k)) };
      },
    },
  },
};
