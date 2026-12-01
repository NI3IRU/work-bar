<img src="plugin/.claude-plugin/icon.png" alt="" width="96" align="right">

# work-bar

**English** · [Deutsch](README.de.md)

A mod for Claude Code with one line above the prompt: a green progress bar
that shows how far Claude is with its work, and a button that lists your
earlier messages in this conversation.

<img src="assets/work-bar-en.png" alt="Green progress bar above the prompt: 50% (3/5) · Reviewing code · Running nproc, with a Prompts button on the right" width="640">

- After the bar: the percentage, the finished and total steps, the current
  step, and the text Claude's status line shows right now (e.g. "Running nproc").
- On the right, always: **☰ Prompts**. It opens a pane beside the chat with all
  your messages of this conversation; a click unfolds one, together with
  Claude's answer to it. `/prompts` (or `/eingaben`) opens it too.
- After Claude's answer the bar stays with its final state until your next
  message. Without any work yet, only the button is shown.
- The text is cut so the button always fits; on narrow screens the bar gets
  shorter too (8 to 24 characters).

Formerly **progress-bar**. If you installed that, remove it and install
work-bar instead (see Install), or you will see two bars.

## Where the progress comes from

In this order:

1. **Claude's plan.** The mod gives Claude its own tool
   (`mcp__work-bar__progress`). For work with 3 or more steps, Claude first
   reports the plan (`{"plan": [...]}`) and then each finished step
   (`{"done": "<step>"}`). An unknown step is refused; steps with the same name
   are checked off one at a time. When Claude finishes normally, every step of
   the plan counts as done.
2. **Claude's task list** (TaskCreate / TaskUpdate / TodoWrite), only when there
   is no plan.
3. **An estimate.** Without a plan or list the bar fills with every step
   (15 % of what is left each time, at most 95 %), without a percentage.

The answer after the last step counts as a step of its own, so the bar reaches
100 % only when Claude is really done. If you stop Claude or an error occurs,
the bar keeps where it got to and says so. Every new message starts with an
empty bar, unless you send it while Claude is still working. An unfinished plan
(for example after you stopped Claude) stays shown, so Claude can continue it;
if Claude's next answer does not touch it, it disappears. Subagents are not
counted: their steps, tasks and their end do not change the bar.

## Your prompts

A click on a message unfolds it: your message, then **Claude's answer** below
it. Only Claude's final answer to that message is shown, not its notes while
working or tool output. Long answers show their first 15 lines or 1,500 characters; **Whole answer**
unfolds the rest. **Copy** and **Copy answer** put either on the clipboard.
(Text in the pane cannot be selected with the mouse: the app does not allow
that for mod panes.) While the pane is open, it updates itself after each of
Claude's answers.

The list is read from the conversation Claude Code keeps anyway; the mod
writes no files and keeps nothing after the session ends. Only what you typed
is listed: no tool results, no system notes, no summary after `/compact`.
Messages from before a `/compact` or `/clear` are no longer in the
conversation, so they are not listed either. Messages you send after the mod
loaded show the time.

## Settings

work-bar needs no settings. If you want to change something, put it under
`env` in your Claude Code settings, `~/.claude/settings.json` (on Windows
`C:\Users\<name>\.claude\settings.json`); changes apply without a restart:

```json
{ "env": { "WORK_BAR_LANGUAGE": "de", "WORK_BAR_PROMPTS": "off" } }
```

- `WORK_BAR_PROMPTS`: `off` hides the button (`/prompts` still works).
- `WORK_BAR_LANGUAGE`: a language code such as `de`, `fr` or `pt-BR`
  (`PROGRESS_BAR_LANGUAGE` from progress-bar still works).

## Language

The labels come in eight languages:

| Language | Working | Done | Paused | Stopped | Error | Button |
|---|---|---|---|---|---|---|
| English | Working… | Done | Paused | Stopped | Error | ☰ Prompts |
| Deutsch | Arbeite… | Fertig | Pausiert | Abgebrochen | Fehler | ☰ Eingaben |
| Français | En cours… | Terminé | En pause | Interrompu | Erreur | ☰ Messages |
| Español | Trabajando… | Listo | En pausa | Cancelado | Error | ☰ Mensajes |
| Italiano | In corso… | Fatto | In pausa | Interrotto | Errore | ☰ Messaggi |
| Nederlands | Bezig… | Klaar | Gepauzeerd | Afgebroken | Fout | ☰ Berichten |
| Português | Trabalhando… | Concluído | Pausado | Interrompido | Erro | ☰ Mensagens |
| Polski | Pracuję… | Gotowe | Wstrzymano | Przerwano | Błąd | ☰ Wiadomości |

The language is read once at the start, and again at the next step whenever
Claude Code re-reads its settings, so a change applies without a restart. The
first that names a known language wins:

1. `WORK_BAR_LANGUAGE` under `env` in the settings (exported in your shell it
   is not read).
2. Claude Code's `language` setting (`german`, `Français`, `es`, …).
3. The system locale (`LC_ALL`, `LC_MESSAGES`, `LANG`, e.g. `it_IT.UTF-8`); set
   under `env` in the settings, these win over the system's.
4. Otherwise English.

Missing your language? Open an issue or a pull request on GitHub. In
`plugin/hooks/register.tsx` it takes two entries: the labels in `TEXT` and the
names Claude Code's `language` setting may use for it in `NAMES`.

## Install

At the prompt of Claude Code in a terminal:

```
/plugin install work-bar --marketplace NI3IRU/work-bar
```

From a shell:

```
claude plugin install work-bar --marketplace NI3IRU/work-bar
```

In the desktop app: **+** next to the prompt → **Plugins** → **Add marketplace**
with `NI3IRU/work-bar`, then **Add plugin**.

## Development

The mod lives in `plugin/`, the tests in `tests/`, so an install only copies
what the mod needs. Run the tests with:

```
./scripts/test.sh
```

Claude Code writes the type definitions for `claude-code` to
`plugin/.claude-plugin/types/` when it loads the mod while you develop it.
For your editor to find them, add a `tsconfig.json` in `plugin/`:

```json
{ "extends": "./.claude-plugin/types/tsconfig.json" }
```

Both are ignored by git.

## License

MIT, see [LICENSE](LICENSE). Changes per version: [CHANGELOG.md](CHANGELOG.md).
