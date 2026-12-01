# Changelog

## 0.8.1

- Long answers in the prompts pane are now also cut by length (about 1,500
  characters, at a word end), not only after 15 lines, so a few long
  paragraphs no longer fill the pane. A code block cut in the middle is closed.

## 0.8.0

- The prompts pane now shows **Claude's answer** under each unfolded message:
  the final answer only, long answers cut to 15 lines with **Whole answer**,
  and a **Copy answer** button. Both texts are shown formatted.
- While the pane is open, it re-reads the conversation after each of Claude's
  answers, so new messages appear with their answer without reopening it.

## 0.7.1

- Fixed: the prompts list showed system notes the app attaches to a message
  (such as `<system-reminder>` on the first message of a new conversation).
  They are now removed; only what you typed is listed.

## 0.7.0

- Renamed from **progress-bar** to **work-bar**; the repository is now
  `NI3IRU/work-bar`. Remove progress-bar before installing work-bar.
- New: a **☰ Prompts** button at the right of the bar's line (always shown,
  also without a bar). It opens a pane with all your messages of this
  conversation; a click unfolds one, with a Copy button. Also `/prompts` and
  `/eingaben`. `WORK_BAR_PROMPTS: "off"` hides the button.
- The bar's text is cut so the button always fits in the same line.
- Fixed: the bar could fall back to English after Claude Code re-read only part
  of its settings. The mod now re-reads the settings itself at the next step.
- `WORK_BAR_LANGUAGE` replaces `PROGRESS_BAR_LANGUAGE` (which still works).

## 0.6.3

- `LC_ALL`, `LC_MESSAGES` and `LANG` set under `env` in the settings now win
  over the system's, follow changes right away and no longer stick after they
  are removed.

## 0.6.2

- Fixed: after `PROGRESS_BAR_LANGUAGE` was removed from the settings, the bar
  could stay in that language until Claude Code restarted. The variable is now
  read from the settings only, not from the process environment.

## 0.6.1

- The language is read once at the start. After that the mod reads nothing
  itself and only listens along when Claude Code re-reads its settings, so a
  changed language applies right away, without extra reads per message.

## 0.6.0

- Six more languages: French, Spanish, Italian, Dutch, Portuguese, Polish.
- A changed language applies without a restart.
- An unknown `language` setting falls back to the system locale, then English.

## 0.5.0

- An unfinished plan (e.g. after you stopped Claude) stays shown across your
  next message so Claude can continue it; if Claude's next answer does not
  touch it, it disappears.
- The mod moved to `plugin/`: an install copies only what the mod needs.
- Tests run with `scripts/test.sh`; generated types are ignored by git.

## 0.4.1

- No more "userConfig option not yet set" notice after installing: the
  language is detected automatically, `PROGRESS_BAR_LANGUAGE` fixes it.
- Removed the `icon` key that the app's sync warned about.

## 0.4.0

- English labels; German when Claude Code or the system is set to German.

## 0.3.0

First published version.

- Green progress bar above the prompt, with percentage, steps, the current
  step and Claude's status line.
- Progress from Claude's own plan (via the mod's tool), the task list, or an
  estimate.
- Subagents and messages sent while Claude works do not disturb the bar.
- The bar shortens on narrow screens.
