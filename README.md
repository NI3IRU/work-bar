<img src="plugin/.claude-plugin/icon.png" alt="" width="96" align="right">

# progress-bar

**English** · [Deutsch](README.de.md)

A mod for Claude Code that shows a green progress bar above the prompt while
Claude works:

<img src="assets/preview.png" alt="Green progress bar above the prompt: 50% (3/5) · Reviewing code · Running nproc" width="640">

- After the bar: the percentage, the finished/total steps, the current step,
  and the text Claude's working indicator shows right now.
- After the turn the bar stays with its final state until your next message.
- On narrow screens the bar gets shorter (8 to 24 characters) and the text is
  cut off, so the line never wraps.

## Where the progress comes from

In this order:

1. **Claude's plan.** The mod gives Claude its own tool
   (`mcp__progress-bar__progress`). For work with 3 or more steps, Claude first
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

## Language

The bar's labels (*Working…*, *Done*, *Paused*, *Stopped*, *Error*) come in
English and German:

- By default: German when Claude Code's `language` setting or the system
  locale (`LC_ALL`, `LC_MESSAGES`, `LANG`) is German, otherwise English.
- To fix the language, set `PROGRESS_BAR_LANGUAGE` to `en` or `de`, for
  example in `~/.claude/settings.json`:

  ```json
  { "env": { "PROGRESS_BAR_LANGUAGE": "de" } }
  ```

## Install

At the prompt of Claude Code in a terminal:

```
/plugin install progress-bar --marketplace NI3IRU/progress-bar
```

From a shell:

```
claude plugin install progress-bar --marketplace NI3IRU/progress-bar
```

In the desktop app: **+** next to the prompt → **Plugins** → **Add marketplace**
with `NI3IRU/progress-bar`, then **Add plugin**.

## Development

The mod lives in `plugin/`, the tests in `tests/`, so an install only copies
what the mod needs. Run the tests with:

```
./scripts/test.sh
```

The type definitions for `claude-code` are written by Claude Code itself when
it loads the mod (for example with `claude --plugin-dir plugin`), into
`plugin/.claude-plugin/types/` together with a `tsconfig.json`; both are
ignored by git.

## License

MIT, see [LICENSE](LICENSE).
