# Calendar files

Events from the `.ics` files in a folder you choose (exported from any calendar app), one
row per event, repeats included from a month ago to half a year ahead.

    tb1 c $ics_events[starts=this-week;sort=starts]{title,starts,location}

Self-hosted: `python -m guin_ai source add ics ~/Calendars`. Hosted: the desktop app sends the
folder's files. Read-only: nothing is sent anywhere.
