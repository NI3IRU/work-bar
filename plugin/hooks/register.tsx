import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMessage } from 'claude-code'

import type { Progress, Task, TaskStatus } from '../types'

const EMPTY: Progress = { tasks: [], isWorking: false, toolCalls: 0 }
const progress = atom({ plugin: 'work-bar', key: 'progress' } as const, EMPTY)

// Der Balken nimmt ein Drittel der Zeile, zwischen 8 und 24 Zeichen; der Text
// dahinter wird gekürzt, damit die Zeile auch auf dem Handy nicht umbricht.
const barWidth = (columns: number) => Math.max(8, Math.min(24, Math.floor(columns / 3)))

const bar = (ratio: number, width: number) => {
  const filled = Math.round(Math.max(0, Math.min(1, ratio)) * width)
  return ['█'.repeat(filled), '░'.repeat(width - filled)] as const
}

const fit = (text: string, room: number) =>
  room <= 0 ? '' : text.length <= room ? text : room === 1 ? '…' : `${text.slice(0, room - 1)}…`

// Die Beschriftungen. Weitere Sprachen: ein Eintrag hier und ihre Namen in NAMES.
const TEXT = {
  en: {
    working: 'Working…', done: 'Done', paused: 'Paused', aborted: 'Stopped', error: 'Error', task: 'Task',
    prompts: '☰ Prompts', title: 'Your prompts', count: (n: number) => `${n} prompts`, copy: 'Copy',
    copied: 'Copied.', copyFailed: 'Could not copy', none: 'No prompts yet.',
    command: 'List your prompts in this conversation',
    you: 'Your message', answer: "Claude's answer", noAnswer: '(no answer)',
    more: 'Whole answer', less: 'Shorter', copyAnswer: 'Copy answer',
  },
  de: {
    working: 'Arbeite…', done: 'Fertig', paused: 'Pausiert', aborted: 'Abgebrochen', error: 'Fehler', task: 'Aufgabe',
    prompts: '☰ Eingaben', title: 'Deine Eingaben', count: (n: number) => `${n} Nachrichten`, copy: 'Kopieren',
    copied: 'Kopiert.', copyFailed: 'Kopieren ging nicht', none: 'Noch keine Nachrichten.',
    command: 'Liste deiner Nachrichten in dieser Unterhaltung',
    you: 'Deine Nachricht', answer: 'Antwort von Claude', noAnswer: '(keine Antwort)',
    more: 'Ganze Antwort', less: 'Kürzer', copyAnswer: 'Antwort kopieren',
  },
  fr: {
    working: 'En cours…', done: 'Terminé', paused: 'En pause', aborted: 'Interrompu', error: 'Erreur', task: 'Tâche',
    prompts: '☰ Messages', title: 'Vos messages', count: (n: number) => `${n} messages`, copy: 'Copier',
    copied: 'Copié.', copyFailed: 'Copie impossible', none: 'Aucun message pour le moment.',
    command: 'Vos messages dans cette conversation',
    you: 'Votre message', answer: 'Réponse de Claude', noAnswer: '(pas de réponse)',
    more: 'Réponse complète', less: 'Plus court', copyAnswer: 'Copier la réponse',
  },
  es: {
    working: 'Trabajando…', done: 'Listo', paused: 'En pausa', aborted: 'Cancelado', error: 'Error', task: 'Tarea',
    prompts: '☰ Mensajes', title: 'Tus mensajes', count: (n: number) => `${n} mensajes`, copy: 'Copiar',
    copied: 'Copiado.', copyFailed: 'No se pudo copiar', none: 'Aún no hay mensajes.',
    command: 'Tus mensajes en esta conversación',
    you: 'Tu mensaje', answer: 'Respuesta de Claude', noAnswer: '(sin respuesta)',
    more: 'Respuesta completa', less: 'Más corto', copyAnswer: 'Copiar respuesta',
  },
  it: {
    working: 'In corso…', done: 'Fatto', paused: 'In pausa', aborted: 'Interrotto', error: 'Errore', task: 'Attività',
    prompts: '☰ Messaggi', title: 'I tuoi messaggi', count: (n: number) => `${n} messaggi`, copy: 'Copia',
    copied: 'Copiato.', copyFailed: 'Copia non riuscita', none: 'Ancora nessun messaggio.',
    command: 'I tuoi messaggi in questa conversazione',
    you: 'Il tuo messaggio', answer: 'Risposta di Claude', noAnswer: '(nessuna risposta)',
    more: 'Risposta completa', less: 'Più breve', copyAnswer: 'Copia risposta',
  },
  nl: {
    working: 'Bezig…', done: 'Klaar', paused: 'Gepauzeerd', aborted: 'Afgebroken', error: 'Fout', task: 'Taak',
    prompts: '☰ Berichten', title: 'Je berichten', count: (n: number) => `${n} berichten`, copy: 'Kopiëren',
    copied: 'Gekopieerd.', copyFailed: 'Kopiëren mislukt', none: 'Nog geen berichten.',
    command: 'Je berichten in dit gesprek',
    you: 'Je bericht', answer: 'Antwoord van Claude', noAnswer: '(geen antwoord)',
    more: 'Volledig antwoord', less: 'Korter', copyAnswer: 'Antwoord kopiëren',
  },
  pt: {
    working: 'Trabalhando…', done: 'Concluído', paused: 'Pausado', aborted: 'Interrompido', error: 'Erro', task: 'Tarefa',
    prompts: '☰ Mensagens', title: 'Suas mensagens', count: (n: number) => `${n} mensagens`, copy: 'Copiar',
    copied: 'Copiado.', copyFailed: 'Não foi possível copiar', none: 'Nenhuma mensagem ainda.',
    command: 'Suas mensagens nesta conversa',
    you: 'Sua mensagem', answer: 'Resposta do Claude', noAnswer: '(sem resposta)',
    more: 'Resposta completa', less: 'Mais curto', copyAnswer: 'Copiar resposta',
  },
  pl: {
    working: 'Pracuję…', done: 'Gotowe', paused: 'Wstrzymano', aborted: 'Przerwano', error: 'Błąd', task: 'Zadanie',
    prompts: '☰ Wiadomości', title: 'Twoje wiadomości', count: (n: number) => `${n} wiadomości`, copy: 'Kopiuj',
    copied: 'Skopiowano.', copyFailed: 'Nie udało się skopiować', none: 'Brak wiadomości.',
    command: 'Twoje wiadomości w tej rozmowie',
    you: 'Twoja wiadomość', answer: 'Odpowiedź Claude', noAnswer: '(brak odpowiedzi)',
    more: 'Cała odpowiedź', less: 'Krócej', copyAnswer: 'Kopiuj odpowiedź',
  },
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
// WORK_BAR_LANGUAGE (früher PROGRESS_BAR_LANGUAGE), dann Claude Codes
// Einstellung `language`, dann die Systemsprache; im Zweifel Englisch.
// Variablen zählen zuerst aus den Einstellungen: Claude Code lässt eine
// Variable in der Umgebung des Prozesses stehen, auch wenn sie aus den
// Einstellungen gelöscht wird, und die Sprache bliebe sonst hängen.
// Die eigenen Variablen der Mod zählen deshalb nur aus den Einstellungen.
const pickLang = (settings: unknown, fixed: Fixed): Lang => {
  const s = view(settings)
  const fromSettings =
    langOf(s.env?.WORK_BAR_LANGUAGE) ?? langOf(s.env?.PROGRESS_BAR_LANGUAGE) ?? langOf(s.language)
  if (fromSettings !== undefined) return fromSettings
  for (const key of LOCALE_KEYS) {
    const value = s.env !== undefined && key in s.env ? s.env[key] : fixed[key]
    const lang = langOf(value)
    if (lang !== undefined) return lang
  }
  return 'en'
}

// Der Eingaben-Knopf ist an, außer WORK_BAR_PROMPTS sagt "off" (oder "false", "0", "aus").
const pickPrompts = (settings: unknown): boolean => {
  const v = view(settings).env?.WORK_BAR_PROMPTS
  return !(typeof v === 'string' && /^(off|false|0|no|aus|nein)$/i.test(v.trim()))
}

type Prefs = { lang: Lang; prompts: boolean }

// Liest alles, was Sprache und Knopf bestimmt.
async function readPrefs($: EngineInterface): Promise<Prefs> {
  try {
    const settings = await $.settings.read()
    const env = view(settings).env ?? {}
    const fixed: Fixed = {}
    if (!('LC_ALL' in env)) fixed.LC_ALL = await $.env.get('LC_ALL')
    if (!('LC_MESSAGES' in env)) fixed.LC_MESSAGES = await $.env.get('LC_MESSAGES')
    if (!('LANG' in env)) fixed.LANG = await $.env.get('LANG')
    return { lang: pickLang(settings, fixed), prompts: pickPrompts(settings) }
  } catch {
    return { lang: 'en', prompts: true }
  }
}

// --- Eingaben-Liste ---------------------------------------------------------

const PANE = 'work-bar-prompts'

type Entry = { text: string; at?: number; answer?: string }

// Systemhinweise, die Claude Code oder die App einer Nachricht anhängt
// (<system-reminder>…</system-reminder> und ähnliche), gehören nicht zu deinem
// Text: sie werden entfernt, egal wo sie stehen.
const NOTE = /<(system-reminder|local-command-caveat|local-command-stdout|local-command-stderr|command-name|command-message|command-args|task-notification|user-prompt-submit-hook)>[\s\S]*?<\/\1>/g

const ownText = (text: string) => text.replace(NOTE, '').trim()

const SUMMARY = 'This session is being continued from a previous conversation'

// Nur was du selbst geschrieben hast: keine Werkzeug-Ergebnisse, keine reinen
// Systemhinweise und keine Zusammenfassung nach /compact.
const isOwn = (m: SessionMessage) =>
  m.role === 'user' &&
  (m.toolResults === undefined || m.toolResults.length === 0) &&
  ownText(m.text) !== '' &&
  !ownText(m.text).startsWith(SUMMARY)

// Liest deine Nachrichten aus dem gespeicherten Verlauf, jede mit Claudes
// abschließender Antwort: dem letzten Text, den Claude vor deiner nächsten
// Nachricht geschrieben hat. Nichts wird geschrieben.
async function readHistory($: EngineInterface): Promise<Entry[] | undefined> {
  try {
    const rows = await $.session.messages()
    const entries: Entry[] = []
    for (const m of rows) {
      if (isOwn(m)) {
        entries.push({ text: ownText(m.text) })
      } else if (m.role === 'assistant' && m.text.trim() !== '' && entries.length > 0) {
        entries[entries.length - 1]!.answer = m.text.trim()
      }
    }
    return entries
  } catch {
    return undefined
  }
}

// Der Anfang einer langen Antwort: höchstens 15 Zeilen und höchstens 1500
// Zeichen, an einem Wortende abgeschnitten. undefined, wenn sie ganz passt.
const ANSWER_LINES = 15
const ANSWER_CHARS = 1500
const head = (text: string) => {
  const lines = text.split('\n')
  let cut = lines.length > ANSWER_LINES ? lines.slice(0, ANSWER_LINES).join('\n') : text
  if (cut.length > ANSWER_CHARS) {
    const part = cut.slice(0, ANSWER_CHARS)
    const end = Math.max(part.lastIndexOf(' '), part.lastIndexOf('\n'))
    cut = end > ANSWER_CHARS / 2 ? part.slice(0, end) : part
  }
  if (cut === text) return undefined
  // Ein angefangener Codeblock wird geschlossen, damit die Formatierung hält.
  const fences = (cut.match(/^```/gm) ?? []).length
  return `${cut.trimEnd()} …${fences % 2 === 1 ? '\n```' : ''}`
}

const clock = (ms?: number) => {
  if (ms === undefined) return '     '
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const oneLine = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length <= max ? flat : `${flat.slice(0, max - 1)}…`
}

// Wie viele Spalten der Knopf rechts in der Zeile braucht, mit Abstand.
const buttonColumns = (label: string) => label.length + 6

// Das eigene Werkzeug, über das Claude seinen Plan meldet.
const TOOL = 'mcp__work-bar__progress'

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
  let prompts = true
  // Übernimmt frisch gelesene Einstellungen; true, wenn sich etwas geändert hat.
  const adopt = (read: Prefs) => {
    const changed = read.lang !== lang || read.prompts !== prompts
    lang = read.lang
    prompts = read.prompts
    return changed
  }
  // Ob Claude Code die Einstellungen neu eingelesen hat, seit die Mod zuletzt
  // selbst nachgelesen hat, und ob sie gerade selbst liest.
  let stale = false
  let reading = false
  // Die Eingaben: was seit dem Laden kam (mit Uhrzeit) und was der Verlauf
  // beim letzten Öffnen hergab. Nur im Speicher dieser Sitzung.
  const typed: Entry[] = []
  let fromHistory: Entry[] = []
  let selected: number | undefined
  let whole = false
  // Ob das Eingaben-Fenster offen ist: dann liest die Mod den Verlauf nach
  // jeder Antwort neu, damit neue Nachrichten samt Antwort erscheinen.
  let paneOpen = false
  const allEntries = (): Entry[] => {
    const merged = [...fromHistory]
    for (const entry of typed) {
      const i = merged.findIndex(m => m.text === entry.text && m.at === undefined)
      if (i >= 0) merged[i] = { ...merged[i]!, at: entry.at }
      else if (!merged.some(m => m.text === entry.text)) merged.push(entry)
    }
    return merged
  }
  // Frisch gelesener Verlauf bei offenem Fenster: die Auswahl bleibt.
  const refreshHistory = (entries: Entry[] | undefined) => {
    if (entries !== undefined) fromHistory = entries
  }
  const showHistory = (entries: Entry[] | undefined) => {
    fromHistory = entries ?? []
    selected = undefined
    whole = false
  }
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
    // Das eigene Lesen hört die Mod selbst mit; es zählt nicht als Änderung.
    reading = true
    try {
      adopt(await readPrefs($))
    } finally {
      reading = false
    }
    stale = false
    // Die Befehle zuletzt und abgesichert: Klappt das nicht, laufen Balken und
    // Knopf trotzdem.
    try {
      await $.command.register({ name: 'prompts', description: t().command })
      await $.command.register({ name: 'eingaben', description: TEXT.de.command })
    } catch {
      // ohne Befehle weiter
    }
    return next(e)
  })

  on('command.run', { command: /^(prompts|eingaben)$/ }, async $ => {
    showHistory(await readHistory($))
    await $.ui.open({ id: PANE, title: t().title })
    paneOpen = true
    $.ui.invalidate('ui.render')
    return { text: `${t().title}: ${t().count(allEntries().length)}` }
  })

  on('ui.close', ($, e, next) => {
    if (e.id === PANE) paneOpen = false
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (stale) {
      stale = false
      reading = true
      try {
        if (adopt(await readPrefs($))) $.ui.invalidate('ui.render')
      } finally {
        reading = false
      }
    }
    if (!e.isMeta && e.command === undefined && ownText(e.text) !== '' && !ownText(e.text).startsWith(SUMMARY)) {
      let at: number | undefined
      try {
        at = await $.clock.now()
      } catch {
        at = undefined
      }
      typed.push({ text: ownText(e.text), at })
    }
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

  // Ändern sich die Einstellungen, liest Claude Code sie neu ein. Die Mod merkt
  // sich nur, dass etwas neu ist, und liest beim nächsten Schritt (Nachricht,
  // Werkzeug, Ende der Antwort) einmal selbst nach. Das Ergebnis des fremden
  // Einlesens übernimmt sie nicht: Claude Code liest manchmal nur einen Teil der
  // Einstellungen ein, ohne `language`, und die Sprache fiele zurück.
  on('settings.read', ($, e, next) => {
    if (e.source === undefined && !reading) stale = true
    return next(e)
  })

  // Das eigene Werkzeug: hier beantwortet, ohne Rückfrage, da es nur anzeigt.
  on('tool.call', { tool: /^mcp__work-bar__progress$/ }, async ($, e) => {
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
    if (stale) {
      stale = false
      reading = true
      try {
        if (adopt(await readPrefs($))) $.ui.invalidate('ui.render')
      } finally {
        reading = false
      }
    }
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
    if (stale) {
      stale = false
      reading = true
      try {
        if (adopt(await readPrefs($))) $.ui.invalidate('ui.render')
      } finally {
        reading = false
      }
    }
    // Das Ende eines Subagenten ist nicht das Ende von Claudes Arbeit.
    if (e.agentId !== undefined) return next(e)
    if (paneOpen) {
      refreshHistory(await readHistory($))
      $.ui.invalidate('ui.render')
    }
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

  // Die Zeile über dem Eingabefeld: links der grüne Balken mit dem Text der
  // Arbeitsanzeige, rechts der Knopf für die Eingaben-Liste. Der Text wird so
  // gekürzt, dass der Knopf immer in der Zeile Platz hat.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const p = await read($, progress)
    const isEstimate = p.tasks.length === 0
    // Ohne Liste und ohne Schritte (reine Antwort, fertig) gibt es keinen Balken.
    const hasBar = !(isEstimate && !p.isWorking && p.toolCalls === 0)
    if (!hasBar && !prompts) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const columns = e.props.bodyColumns
    const width = barWidth(columns)
    const room = columns - (prompts ? buttonColumns(t().prompts) : 0)

    const button = prompts ? (
      <Box flexShrink={0} marginLeft={1}>
        <Button
          key="prompts"
          label={t().prompts}
          onPress={async () => {
            showHistory(await readHistory($))
            await $.ui.open({ id: PANE, title: t().title })
            paneOpen = true
    paneOpen = true
            $.ui.invalidate('ui.render')
          }}
        />
      </Box>
    ) : null

    if (!hasBar) {
      return (
        <Box flexDirection="row" justifyContent="flex-end">
          {button}
        </Box>
      )
    }

    let barTree
    if (isEstimate) {
      // Keine Aufgabenliste, also keine bekannte Gesamtzahl. Der Balken füllt
      // sich geschätzt: jeder Schritt holt 15 % des Rests, höchstens bis 95 %.
      // Voll wird er erst, wenn Claude fertig ist. Bei Abbruch oder Fehler
      // bleibt er beim erreichten Stand stehen.
      const estimate = Math.min(0.95, 1 - Math.pow(0.85, p.toolCalls))
      const ended = endLabel(p, t())
      const ratio = p.isWorking || ended !== undefined ? estimate : 1
      const [filledPart, emptyPart] = bar(ratio, width)
      const label = p.isWorking ? (spinnerText ?? t().working) : (ended ?? t().done)
      barTree = (
        <Box>
          <Text color="success" wrap="clip">{filledPart}</Text>
          <Text dimColor>{emptyPart}</Text>
          <Text dimColor wrap="truncate-end">
            {' · '}
            {fit(label, room - width - 3)}
          </Text>
        </Box>
      )
    } else {
      const { filledPart, emptyPart, pct, done, total, state } = summary(p, width, t())
      // Während der Arbeit: der aktuelle Schritt, dahinter der Text der Arbeitsanzeige.
      const step = p.isWorking ? currentStep(p) : undefined
      const label = state ?? ([step, spinnerText].filter(Boolean).join(' · ') || undefined)
      const head = ` ${pct}% `
      const count = `(${done}/${total})`
      const left = room - width - head.length - count.length - 3
      barTree = (
        <Box>
          <Text color="success" wrap="clip">{filledPart}</Text>
          <Text dimColor>{emptyPart}</Text>
          <Text bold>{head}</Text>
          <Text dimColor wrap="truncate-end">
            {count}
            {label && left > 0 ? ` · ${fit(label, left)}` : ''}
          </Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="row" justifyContent="space-between">
        {barTree}
        {button}
      </Box>
    )
  })

  // Das Fenster mit deinen Eingaben. Ein Klick klappt eine Nachricht auf.
  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) => {
    const { Box, Button, Markdown, Text } = $.ui.resolve(e)
    const list = allEntries()
    return (
      <Box flexDirection="column">
        <Text dimColor>{t().count(list.length)}</Text>
        {list.length === 0 && <Text dimColor>{t().none}</Text>}
        {list.map((entry, i) => (
          <Box key={`item:${i}`} flexDirection="column">
            <Button
              key={`row:${i}`}
              label={`${selected === i ? '▾' : '▸'} ${String(i + 1).padStart(2, ' ')}. ${clock(entry.at)}  ${oneLine(entry.text, 70)}`}
              onPress={() => {
                selected = selected === i ? undefined : i
                whole = false
                $.ui.invalidate('ui.render')
              }}
            />
            {selected === i && (
              <Box flexDirection="column" borderStyle="round" paddingX={1}>
                <Text bold>{t().you}</Text>
                <Markdown text={entry.text} />
                <Button
                  key={`copy:${i}`}
                  label={t().copy}
                  onPress={async press => {
                    const res = await $.ui.copy({ text: entry.text, surface: press.surface })
                    $.ui.toast(res.isCopied ? t().copied : `${t().copyFailed}: ${res.reason}`)
                  }}
                />
                <Text> </Text>
                <Text bold color="success">{t().answer}</Text>
                {entry.answer === undefined ? (
                  <Text dimColor>{t().noAnswer}</Text>
                ) : (
                  <Box flexDirection="column">
                    <Markdown text={whole ? entry.answer : (head(entry.answer) ?? entry.answer)} />
                    <Box flexDirection="row">
                      {head(entry.answer) !== undefined && (
                        <Button
                          key={`whole:${i}`}
                          label={whole ? t().less : t().more}
                          onPress={() => {
                            whole = !whole
                            $.ui.invalidate('ui.render')
                          }}
                        />
                      )}
                      <Button
                        key={`copy-answer:${i}`}
                        label={t().copyAnswer}
                        onPress={async press => {
                          const res = await $.ui.copy({ text: entry.answer ?? '', surface: press.surface })
                          $.ui.toast(res.isCopied ? t().copied : `${t().copyFailed}: ${res.reason}`)
                        }}
                      />
                    </Box>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        ))}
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
