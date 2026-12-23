// The notes of an Obsidian vault: each .md file is a note. Its title is the file's name, its
// tags come from the front matter (`tags: [a, b]` or a list) and from #tags in the text, and
// its links are the [[wiki links]] in it. Only files that changed are read again: the rest
// come from the store.

function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  let list = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s*-\s+(.+)$/.exec(line);
    if (item && list) { meta[list].push(item[1].trim()); continue; }
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const value = kv[2].trim();
    if (value === "") { meta[kv[1]] = []; list = kv[1]; continue; }
    list = null;
    meta[kv[1]] = value.startsWith("[") ? value.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean) : value;
  }
  return { meta, body: text.slice(m[0].length) };
}

export function note(path, text, modified) {
  const { meta, body } = frontMatter(text);
  const tags = new Set();
  for (const t of [].concat(meta.tags || [])) tags.add("#" + String(t).replace(/^#/, ""));
  // #tags in the text, not in code or headings
  for (const m of body.replace(/```[\s\S]*?```/g, "").matchAll(/(^|\s)#([\p{L}\p{N}_/-]+)/gu)) tags.add("#" + m[2]);
  const links = [...new Set([...body.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()))];
  const parts = path.split("/");
  const name = parts.pop().replace(/\.md$/i, "");
  return {
    key: path,
    title: meta.title || name,
    folder: parts.join("/") || null,
    tags: [...tags].join(" ") || null,
    body: body.trim().slice(0, 20000),
    links: links.join(", ") || null,
    changed: new Date(modified * 1000).toISOString().slice(0, 10),
  };
}

export default {
  collections: {
    notes: {
      sync(ctx) {
        const known = ctx.store.get("seen") || {};
        const seen = {};
        const upsert = [];
        for (const f of ctx.files.list()) {
          if (!/\.md$/i.test(f.path)) continue;
          seen[f.path] = f.modified;
          if (known[f.path] === f.modified) continue;
          upsert.push(note(f.path, ctx.files.read(f.path), f.modified));
        }
        ctx.store.set("seen", seen);
        return { upsert, remove: Object.keys(known).filter((p) => !(p in seen)) };
      },
    },
  },
};
