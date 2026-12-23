// Events from .ics files (RFC 5545): VEVENTs with their DTSTART, DTEND, SUMMARY, LOCATION and
// DESCRIPTION, and repeats (RRULE: DAILY, WEEKLY with BYDAY, MONTHLY, YEARLY; INTERVAL, COUNT,
// UNTIL; EXDATE) expanded from 30 days ago to 180 days ahead.
//
// Times: a time in UTC (ending in Z) is shown in the user's offset; a time with a TZID, or
// none, is the wall-clock time written (there's no time-zone database in the sandbox).

const DAY = 86400000;
const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function unfold(text) {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function unescape(v) {
  return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
}

function prop(line) {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const head = line.slice(0, colon).split(";");
  const params = {};
  for (const p of head.slice(1)) {
    const [k, v] = p.split("=");
    params[k.toUpperCase()] = v;
  }
  return { name: head[0].toUpperCase(), params, value: line.slice(colon + 1) };
}

// Minutes east of UTC in an ISO offset like "+08:00".
function offsetOf(now) {
  const m = /([+-])(\d\d):?(\d\d)$/.exec(now || "");
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

// A DTSTART-like value as {t, allDay}: t is wall-clock milliseconds (as if UTC).
function when(p, offset) {
  const v = p.value.trim();
  let m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (m) return { t: Date.UTC(+m[1], m[2] - 1, +m[3]), allDay: true };
  m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/.exec(v);
  if (!m) return null;
  let t = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  if (m[7] === "Z") t += offset * 60000;
  return { t, allDay: false };
}

function text(t, allDay) {
  const iso = new Date(t).toISOString();
  return allDay ? iso.slice(0, 10) : iso.slice(0, 10) + " " + iso.slice(11, 16);
}

function rule(value) {
  const r = {};
  for (const part of value.split(";")) {
    const [k, v] = part.split("=");
    r[k.toUpperCase()] = v;
  }
  return r;
}

// The starts of a repeating event, within [from, to).
function repeats(start, r, offset, from, to, skip) {
  const out = [];
  const freq = r.FREQ;
  const every = Math.max(1, Number(r.INTERVAL || 1));
  const count = r.COUNT ? Number(r.COUNT) : Infinity;
  let until = Infinity;
  if (r.UNTIL) {
    const u = when({ value: r.UNTIL }, offset);
    if (u) until = u.t + (u.allDay ? DAY - 1 : 0);
  }
  const days = r.BYDAY ? r.BYDAY.split(",").map((d) => WEEKDAYS.indexOf(d.slice(-2))) : null;
  let n = 0;
  const first = new Date(start);
  for (let step = 0; step < 5000 && n < count; step++) {
    let candidates;
    if (freq === "DAILY") candidates = [start + step * every * DAY];
    else if (freq === "WEEKLY") {
      const weekStart = start + step * every * 7 * DAY - first.getUTCDay() * DAY;
      candidates = (days || [first.getUTCDay()]).slice().sort((a, b) => a - b).map((d) => weekStart + d * DAY);
    } else if (freq === "MONTHLY") {
      const d = new Date(start);
      d.setUTCMonth(first.getUTCMonth() + step * every);
      candidates = d.getUTCDate() === first.getUTCDate() ? [d.getTime()] : [];
    } else if (freq === "YEARLY") {
      const d = new Date(start);
      d.setUTCFullYear(first.getUTCFullYear() + step * every);
      candidates = d.getUTCDate() === first.getUTCDate() ? [d.getTime()] : [];
    } else return [start];
    for (const t of candidates) {
      if (t < start) continue;
      if (t > until || n >= count) return out;
      n++;
      if (t >= from && t < to && !skip.has(t)) out.push(t);
    }
    if (candidates.length && candidates[0] >= to) break;
  }
  return out;
}

export function parse(ics, calendar, now) {
  const offset = offsetOf(now);
  const today = Date.UTC(+now.slice(0, 4), now.slice(5, 7) - 1, +now.slice(8, 10));
  const from = today - 30 * DAY;
  const to = today + 180 * DAY;
  const rows = [];
  let ev = null;
  for (const line of unfold(ics)) {
    if (line === "BEGIN:VEVENT") { ev = { exdates: new Set() }; continue; }
    if (line === "END:VEVENT") {
      if (ev && ev.start) {
        const length = ev.end ? ev.end.t - ev.start.t : ev.start.allDay ? DAY : 0;
        const starts = ev.rrule ? repeats(ev.start.t, rule(ev.rrule), offset, from, to, ev.exdates) : [ev.start.t];
        for (const t of starts) {
          const endT = t + length;
          rows.push({
            key: (ev.uid || ev.title || "event") + "|" + text(t, ev.start.allDay),
            title: ev.title || "(no title)",
            starts: text(t, ev.start.allDay),
            // An all-day event's DTEND is the day after it ends.
            ends: ev.start.allDay ? text(endT - DAY, true) : text(endT, false),
            location: ev.location || null,
            calendar,
            notes: ev.notes || null,
          });
        }
      }
      ev = null;
      continue;
    }
    if (!ev) continue;
    const p = prop(line);
    if (!p) continue;
    if (p.name === "SUMMARY") ev.title = unescape(p.value);
    else if (p.name === "LOCATION") ev.location = unescape(p.value);
    else if (p.name === "DESCRIPTION") ev.notes = unescape(p.value).slice(0, 4000);
    else if (p.name === "UID") ev.uid = p.value;
    else if (p.name === "DTSTART") ev.start = when(p, offset);
    else if (p.name === "DTEND") ev.end = when(p, offset);
    else if (p.name === "RRULE") ev.rrule = p.value;
    else if (p.name === "EXDATE") {
      for (const v of p.value.split(",")) {
        const x = when({ value: v }, offset);
        if (x) ev.exdates.add(x.t);
      }
    }
  }
  return rows;
}

export default {
  collections: {
    events: {
      sync(ctx) {
        const rows = [];
        const seen = new Set();
        for (const f of ctx.files.list()) {
          if (!/\.ics$/i.test(f.path)) continue;
          const calendar = f.path.replace(/\.ics$/i, "").split("/").pop();
          for (const row of parse(ctx.files.read(f.path), calendar, ctx.now)) {
            if (seen.has(row.key)) continue; // the same event in two files
            seen.add(row.key);
            rows.push(row);
          }
        }
        return rows;
      },
    },
  },
};
