import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Progress, Task, TaskStatus } from '../types'

const EMPTY: Progress = { tasks: [], isWorking: false, toolCalls: 0 }
const progress = atom({ plugin: 'progress-bar', key: 'progress' } as const, EMPTY)

// Der Balken nimmt ein Drittel der Zeile, zwischen 8 und 24 Zeichen; der Text
// dahinter wird gekürzt, damit die Zeile auch auf dem Handy nicht umbricht.
const barWidth = (columns: number) => Math.max(8, Math.min(24, Math.floor(columns / 3)))

const bar = (ratio: number, width: number) => {
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * width)
  return ['█'.repeat(filled), '░'.repeat(width - filled)] as const
}

const fit = (text: string, room: number) =>
  room <= 0 ? '' : text.length <= room ? text : room === 1 ? '…' : `${text.slice(0, room - 1)}…`

// Die Beschriftungen des Balkens. Weitere Sprachen: eine Zeile hier und ihre
// Namen in NAMES.
const TEXT = {
  en: { working: 'Working…', done: 'Done', paused: 'Paused', aborted: 'Stopped', error: 'Error', task: 'Task' },
  de: { working: 'Arbeite…', done: 'Fertig', paused: 'Pausiert', aborted: 'Abgebrochen', error: 'Fehler', task: 'Aufgabe' },
  fr: { working: 'En cours…', done: 'Terminé', paused: 'En pause', aborted: 'Interrompu', error: 'Erreur', task: 'Tâche' },
  es: { working: 'Trabajando…', done: 'Listo', paused: 'En pausa', aborted: 'Cancelado', error: 'Error', task: 'Tarea' },
  it: { working: 'In corso…', done: 'Fatto', paused: 'In pausa', aborted: 'Interrotto', error: 'Errore', task: 'Attività' },
  nl: { working: 'Bezig…', done: 'Klaar', paused: 'Gepauzeerd', aborted: 'Afgebroken', error: 'Fout', task: 'Taak' },
  pt: { working: 'Trabalhando…', done: 'Concluído', paused: 'Pausado', aborted: 'Interrompido', error: 'Erro', task: 'Tarefa' },
  pl: { working: 'Pracuję…', done: 'Gotowe', paused: 'Wstrzymano', aborted: 'Przerwano', error: 'Błąd', task: 'Zadanie' },
} as const
type Lang = keyof typeof TEXT
type Labels = (typeof TEXT)[Lang]

// Wie eine Sprache in Claude Codes Einstellung `language` heißen kann.
const NAMES: Record<Lang, readonly string[]> = {
  en: ['english'],
  de: ['german', 'deutsch'],
  fr: ['french', 'français', 'francais'],
  es: ['spanish', 'español', 'espanol', 'castellano'],
  it: ['italian', 'italiano'],
  nl: ['dutch', 'nederlands'],
  pt: ['portuguese', 'português', 'portugues'],
  pl: ['polish', 'polski'],
}

const isLang = (code: string): code is Lang => Object.prototype.hasOwnProperty.call(TEXT, code)

// "de", "de_DE.UTF-8", "pt-BR", "German", "Français" → die Sprache, sonst undefined.
const langOf = (value: unknown): Lang | undefined => {
  if (typeof value !== 'string') return undefined
  const v = value.trim().toLowerCase()
  const code = /^([a-z]{2})([-_.@]|$)/.exec(v)?.[1]
  if (code !== undefined && isLang(code)) return code
  return (Object.keys(NAMES) as Lang[]).find(l => NAMES[l].some(n => v.startsWith(n)))
}

// Die Variablen der Systemsprache, wichtigste zuerst.
const LOCALE_KEYS = ['LC_ALL', 'LC_MESSAGES', 'LANG'] as const
type LocaleKey = (typeof LOCALE_KEYS)[number]

// Was beim Start einmal feststeht: die Systemsprache aus der Umgebung des
// Prozesses, aber nur für Variablen, die nicht in den Einstellungen stehen.
type Fixed = Partial<Record<LocaleKey, string>>

type SettingsView = { env?: Record<string, unknown>; language?: unknown }
const view = (settings: unknown): SettingsView =>
  (typeof settings === 'object' && settings !== null ? settings : {}) as SettingsView

// Die Sprache aus den gemischten Einstellungen und der Systemsprache:
// PROGRESS_BAR_LANGUAGE, dann Claude Codes Einstellung `language`, dann die
// Systemsprache; im Zweifel Englisch.
// Variablen zählen zuerst aus den Einstellungen: Claude Code lässt eine
// Variable in der Umgebung des Prozesses stehen, auch wenn sie aus den
// Einstellungen gelöscht wird, und die Sprache bliebe sonst hängen.
// PROGRESS_BAR_LANGUAGE zählt deshalb nur aus den Einstellungen.
const pickLang = (settings: unknown, fixed: Fixed): Lang => {
  const s = view(settings)
  const fromSettings = langOf(s.env?.PROGRESS_BAR_LANGUAGE) ?? langOf(s.language)
  if (fromSettings !== undefined) return fromSettings
  for (const key of LOCALE_KEYS) {
    const value = s.env !== undefined && key in s.env ? s.env[key] : fixed[key]
    const lang = langOf(value)
    if (lang !== undefined) return lang
  }
  return 'en'
}

// Liest einmal beim Start alles, was die Sprache bestimmt.
async function readLang($: EngineInterface): Promise<{ lang: Lang; fixed: Fixed }> {
  try {
    const settings = await $.settings.read()
    const env = view(settings).env ?? {}
    const fixed: Fixed = {}
    if (!('LC_ALL' in env)) fixed.LC_ALL = await $.env.get('LC_ALL')
    if (!('LC_MESSAGES' in env)) fixed.LC_MESSAGES = await $.env.get('LC_MESSAGES')
    if (!('LANG' in env)) fixed.LANG = await $.env.get('LANG')
    return { lang: pickLang(settings, fixed), fixed }
  } catch {
    return { lang: 'en', fixed: {} }
  }
}

// Das eigene Werkzeug, über das Claude seinen Plan meldet.
const TOOL = 'mcp__progress-bar__progress'

// Die ganze Anleitung steht in der Beschreibung des Werkzeugs: Ein neu
// angemeldetes Werkzeug erreicht Claude schon im nächsten Turn, auch wenn die
// Mod mitten in einer Unterhaltung installiert oder aktualisiert wird. Ein
// Abschnitt im System-Prompt käme dort erst nach /compact oder /clear an.
const TOOL_DESCRIPTION = `Shows the user a live progress bar for your current work.
Use it for any task with 3 or more steps (tool calls, edits, checks):
1. Before starting, call it once with {"plan": ["step", ...]}: short step names, in order.
2. Each time a step is finished, call it with {"done": "<step name>"} (or its 1-based number).
3. If the plan changes, send a new plan; finished steps with the same name stay finished.
An unfinished plan from an earlier message stays shown: continue it with "done",
or send a new plan when the work is different.
Skip it for simple answers and single-step work. It only updates the display:
do not mention the bar or these calls in your reply.`

// Schritte des eigenen Plans tragen ihre Position als Kennung, so bleiben auch
// gleichnamige Schritte getrennt.
const isPlanTask = (t: Task) => t.id.startsWith('plan:')
const hasPlan = (p: Progress) => p.tasks.some(isPlanTask)

export const register: Register = on => {
  let lang: Lang = 'en'
  let fixed: Fixed = {}
  const t = (): Labels => TEXT[lang]

  // Was die Arbeitsanzeige gerade sagt ("Running nproc"). Ein Zeichen-Hook
  // darf keinen $.state schreiben, also hält das Modul den Text selbst und
  // lässt den Balken neu zeichnen, sobald er sich ändert.
  let spinnerText: string | undefined

  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'progress',
      description: TOOL_DESCRIPTION,
      isDeferred: false,
      inputSchema: {
        type: 'object',
        properties: {
          plan: {
            type: 'array',
            items: { type: 'string' },
            description: 'All steps of the work, in order. Replaces the current plan.',
          },
          done: {
            type: 'string',
            description: 'The name (or 1-based number) of a step that is now finished.',
          },
        },
      },
    })
    // Die Sprache erst nach dem Werkzeug: Schlägt das Lesen fehl, bleibt es bei
    // Englisch, das Werkzeug ist trotzdem da.
    const read = await readLang($)
    lang = read.lang
    fixed = read.fixed
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // Eine Nachricht, die mitten in die laufende Arbeit kommt, setzt nichts zurück.
    if (e.turnId !== undefined) return next(e)
    spinnerText = undefined
    await update($, progress, p => ({
      // Jede Nachricht startet frisch. Nur ein unfertiger eigener Plan (etwa
      // nach einem Abbruch) bleibt stehen, damit Claude ihn fortsetzen kann.
      // Eine liegengebliebene Aufgabenliste verschwindet; arbeitet Claude an
      // alten Aufgaben weiter, kommen sie mit ihrem nächsten TaskUpdate wieder.
      tasks: hasPlan(p) && p.tasks.some(t => t.status !== 'completed') ? p.tasks.filter(isPlanTask) : [],
      isWorking: true,
      toolCalls: 0,
      endReason: undefined,
      planTouched: false,
    }))
    return next(e)
  })

  // Ändern sich die Einstellungen, liest Claude Code sie neu ein. Die Mod liest
  // dabei nur mit, ohne selbst zu lesen oder etwas zu ändern, und übernimmt
  // eine geänderte Sprache sofort.
  on('settings.read', async ($, e, next) => {
    const merged = await next(e)
    if (e.source === undefined) {
      const now = pickLang(merged, fixed)
      if (now !== lang) {
        lang = now
        $.ui.invalidate('ui.render')
      }
    }
    return merged
  })

  // Das eigene Werkzeug: hier beantwortet, ohne Rückfrage, da es nur anzeigt.
  on('tool.call', { tool: /^mcp__progress-bar__progress$/ }, async ($, e) => {
    // Der Balken zeigt nur die Arbeit der Hauptunterhaltung.
    if (e.agentId !== undefined) return { result: 'Ignored: only the main conversation shows progress.' }
    const input = e as unknown as { plan?: unknown; done?: unknown }
    const p = await read($, progress)

    if (Array.isArray(input.plan)) {
      const titles = input.plan.map(String).map(t => t.trim()).filter(t => t !== '')
      if (titles.length === 0) return { deny: 'plan must list at least one step.' }
      // Erledigte Schritte bleiben erledigt, je Name so oft, wie sie erledigt waren.
      const wasDone = new Map<string, number>()
      for (const t of p.tasks.filter(isPlanTask)) {
        if (t.status === 'completed') wasDone.set(t.subject, (wasDone.get(t.subject) ?? 0) + 1)
      }
      const tasks: Task[] = titles.map((title, i) => {
        const left = wasDone.get(title) ?? 0
        if (left > 0) wasDone.set(title, left - 1)
        return { id: `plan:${i}`, subject: title, status: left > 0 ? 'completed' : 'pending' }
      })
      await update($, progress, q => ({ ...q, isWorking: true, planTouched: true, tasks }))
      return { result: `Plan set: ${tasks.length} steps.` }
    }

    if (input.done !== undefined) {
      const key = String(input.done).trim()
      const n = Number(key)
      const target = Number.isInteger(n) && n >= 1 && n <= p.tasks.length
        ? p.tasks[n - 1]
        : (p.tasks.find(t => t.subject === key && t.status !== 'completed') ??
          p.tasks.find(t => t.subject === key))
      if (target === undefined) {
        const steps = p.tasks.map(t => t.subject).join(', ')
        return { deny: steps ? `Unknown step "${key}". Steps: ${steps}` : 'No plan yet: send {"plan": [...]} first.' }
      }
      await update($, progress, q => ({
        ...q,
        planTouched: true,
        tasks: q.tasks.map(t => (t.id === target.id ? { ...t, status: 'completed' as const } : t)),
      }))
      const done = p.tasks.filter(t => t.status === 'completed' || t.id === target.id).length
      return { result: `Done: ${done}/${p.tasks.length}.` }
    }

    return { deny: 'Send {"plan": [...]} or {"done": "<step>"}.' }
  })

  on('tool.call', async ($, e, next) => {
    // Eigene Meldungen und alles, was Subagenten tun, zählt nicht mit.
    if ((e.tool as string) === TOOL || e.agentId !== undefined) return next(e)
    await update($, progress, p => ({ ...p, isWorking: true, toolCalls: p.toolCalls + 1 }))
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError) return ran
    if (e.tool !== 'TodoWrite' && e.tool !== 'TaskCreate' && e.tool !== 'TaskUpdate') return ran
    // Hat Claude in diesem Turn einen eigenen Plan gemeldet, hat er Vorrang vor
    // der Aufgabenliste. Ein alter Plan aus einer früheren Nachricht weicht ihr.
    const now = await read($, progress)
    if (hasPlan(now)) {
      if (now.planTouched) return ran
      await update($, progress, p => ({ ...p, tasks: p.tasks.filter(t => !isPlanTask(t)) }))
    }

    if (e.tool === 'TodoWrite') {
      const tasks: Task[] = e.todos.map((t, i) => ({
        id: `todo-${i}`,
        subject: t.content,
        activeForm: t.activeForm,
        status: t.status,
      }))
      await update($, progress, p => ({ ...p, tasks }))
    } else if (e.tool === 'TaskCreate') {
      const r = ran.result as { task?: { id: string; subject: string } } | undefined
      const id = r?.task?.id
      if (id !== undefined) {
        const task: Task = { id, subject: e.subject, activeForm: e.activeForm, status: 'pending' }
        await update($, progress, p => ({ ...p, tasks: [...p.tasks.filter(t => t.id !== id), task] }))
      }
    } else if (e.tool === 'TaskUpdate') {
      const { taskId, status, subject, activeForm } = e
      await update($, progress, p => ({
        ...p,
        tasks:
          status === 'deleted'
            ? p.tasks.filter(t => t.id !== taskId)
            : !p.tasks.some(t => t.id === taskId)
              ? [
                  ...p.tasks,
                  {
                    id: taskId,
                    subject: subject ?? `${t().task} ${taskId}`,
                    activeForm,
                    status: (status as TaskStatus | undefined) ?? 'pending',
                  },
                ]
              : p.tasks.map(t =>
                t.id === taskId
                  ? {
                      ...t,
                      status: (status as TaskStatus | undefined) ?? t.status,
                      subject: subject ?? t.subject,
                      activeForm: activeForm ?? t.activeForm,
                    }
                  : t,
              ),
      }))
    }
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    // Das Ende eines Subagenten ist nicht das Ende von Claudes Arbeit.
    if (e.agentId !== undefined) return next(e)
    const endReason = e.isAborted ? 'aborted' : e.reason
    await update($, progress, p => ({
      ...p,
      isWorking: false,
      endReason,
      tasks:
        endReason !== 'answer' || !hasPlan(p)
          ? p.tasks
          : p.planTouched
            ? // Normal fertig: ein vergessener letzter Haken zählt als erledigt.
              p.tasks.map(t => (isPlanTask(t) ? { ...t, status: 'completed' as const } : t))
            : // Ein alter Plan, den Claude diesmal nicht angefasst hat, gehörte
              // nicht zu dieser Antwort: er verschwindet.
              p.tasks.filter(t => !isPlanTask(t)),
    }))
    return next(e)
  })

  // Die Arbeitsanzeige bleibt unverändert; die Mod liest nur ihren Text mit,
  // damit er hinter dem grünen Balken steht.
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    const text = e.props.message ?? e.props.word
    if (text !== spinnerText) {
      spinnerText = text
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  // Der grüne Balken über dem Eingabefeld. Variante A: dahinter steht,
  // solange Claude arbeitet, derselbe Text wie in der Arbeitsanzeige.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const p = await read($, progress)
    const isEstimate = p.tasks.length === 0
    // Ohne Liste und ohne Schritte (reine Antwort, fertig): nichts anzeigen.
    if (isEstimate && !p.isWorking && p.toolCalls === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const columns = e.props.bodyColumns
    const width = barWidth(columns)

    if (isEstimate) {
      // Variante 1: keine Aufgabenliste, also keine bekannte Gesamtzahl.
      // Der Balken füllt sich geschätzt: jeder Schritt holt 15 % des Rests,
      // höchstens bis 95 %. Voll wird er erst, wenn Claude fertig ist.
      // Bei Abbruch oder Fehler bleibt der Balken beim erreichten Stand stehen.
      const estimate = Math.min(0.95, 1 - Math.pow(0.85, p.toolCalls))
      const ended = endLabel(p, t())
      const ratio = p.isWorking || ended !== undefined ? estimate : 1
      const [filledPart, emptyPart] = bar(ratio, width)
      const label = p.isWorking ? (spinnerText ?? t().working) : (ended ?? t().done)
      return (
        <Box>
          <Text color="success">{filledPart}</Text>
          <Text dimColor>{emptyPart}</Text>
          <Text dimColor> · {fit(label, columns - width - 3)}</Text>
        </Box>
      )
    }

    const { filledPart, emptyPart, pct, done, total, state } = summary(p, width, t())
    // Während der Arbeit: der aktuelle Schritt, dahinter der Text der Arbeitsanzeige.
    const step = p.isWorking ? currentStep(p) : undefined
    const label = state ?? ([step, spinnerText].filter(Boolean).join(' · ') || undefined)
    const head = ` ${pct}% `
    const count = `(${done}/${total})`
    const room = columns - width - head.length - count.length - 3

    return (
      <Box>
        <Text color="success">{filledPart}</Text>
        <Text dimColor>{emptyPart}</Text>
        <Text bold>{head}</Text>
        <Text dimColor>
          {count}
          {label && room > 0 ? ` · ${fit(label, room)}` : ''}
        </Text>
      </Box>
    )
  })
}

// Ein Stand für beide Anzeigen. Solange Claude arbeitet, zählt der Abschluss
// (die Antwort nach der letzten Aufgabe) als eigener Schritt: 100 % erst am Ende.
const summary = (p: Progress, width: number, text: Labels) => {
  const total = p.tasks.length
  const done = p.tasks.filter(t => t.status === 'completed').length
  const steps = p.isWorking ? total + 1 : total
  const ratio = steps === 0 ? 0 : done / steps
  const [filledPart, emptyPart] = bar(ratio, width)
  const state = p.isWorking
    ? undefined
    : done === total
      ? text.done
      : (endLabel(p, text) ?? text.paused)
  return { filledPart, emptyPart, ratio, pct: Math.round(ratio * 100), done, total, state }
}

// Wie der letzte Turn endete, wenn nicht mit einer normalen Antwort.
const endLabel = (p: Progress, text: Labels) =>
  p.endReason === 'aborted'
    ? text.aborted
    : p.endReason === 'error' || p.endReason === 'refusal'
      ? text.error
      : undefined

// Woran Claude gerade ist: im eigenen Plan der erste offene Schritt, in der
// Aufgabenliste die Aufgabe, die gerade läuft.
const currentStep = (p: Progress) => {
  const t = hasPlan(p)
    ? p.tasks.find(x => x.status !== 'completed')
    : p.tasks.find(x => x.status === 'in_progress')
  return t === undefined ? undefined : (t.activeForm ?? t.subject)
}
