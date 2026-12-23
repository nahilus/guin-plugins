# Obsidian

The notes of an Obsidian vault (or any folder of `.md` files): title, folder, tags, text,
links and when each changed. Searchable by meaning with `~`.

    ol1 c $obsidian_notes~"garden plans"{title,folder}

Self-hosted: `python -m guin_ai source add obsidian ~/Vault`. Hosted: the desktop app sends
the vault's files, then only those that change. Read-only: nothing is sent anywhere.
