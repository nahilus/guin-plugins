# Guin plug-ins

Plug-ins for [Guin](https://askguin.com), the assistant whose screen builds itself. Each one is a small
JavaScript program that runs in a sandbox on Guin's server. It can only do what its `plugin.json` asks
for, which Guin shows before you install one.

These come with Guin, installed for every account:

| Plug-in | What it adds | What it may do |
| --- | --- | --- |
| [weather](weather) | The week's forecast for any place | Connects to Open-Meteo |
| [map](map) | Records with addresses or coordinates as pins on a map | Sends the addresses it shows to OpenStreetMap |
| [kanban](kanban) | Records as cards in columns | Nothing beyond drawing |
| [gauge](gauge) | One number on a dial | Nothing beyond drawing |
| [ics](ics) | Events from `.ics` calendar files | Reads the folder you choose |
| [csv](csv) | The rows of `.csv` spreadsheets | Reads the folder you choose |
| [obsidian](obsidian) | The notes of an Obsidian vault, or any folder of Markdown | Reads the folder you choose |

## What's in a plug-in

    weather/
      plugin.json    what it is, what it adds and what it may do
      main.js        its code, in one file
      icon.svg
      README.md
      tests/*.json   calls with recorded answers, run in Guin's own engine
      evals/*.yaml   requests the assistant should answer with it

## Changing one

Guin uses this repository as a git submodule at one commit, so a change here reaches people when Guin
moves to a newer commit. Raise `version` in `plugin.json` with every change to its code. If a new version
asks to do more than before, people are asked first.

Guin's own tests check every plug-in here: the manifest, the size, its tests, that it draws the same
thing twice, and that it asks for no more than it uses.

## Licence

MIT. See [LICENSE](LICENSE).
