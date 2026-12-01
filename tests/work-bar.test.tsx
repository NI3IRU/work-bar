import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { TestBody } from 'claude-code/testing'

const SURFACES = ['terminal', 'desktop'] as const

const band = (surface: (typeof SURFACES)[number], bodyColumns = 80) =>
  ({
    plugin: 'work-bar',
    surface,
    component: 'AbovePrompt',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: true,
      maxRows: 4,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 4 },
      view: {},
    },
  }) as const

// Die Hooks des Tests stehen für die Engine unter der Mod.
const engine = (on: On) => {
  let nextId = 1
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', (_, e) =>
    e.tool === 'TaskCreate'
      ? { result: { task: { id: String(nextId++), subject: e.subject } } }
      : { result: {} },
  )
}

// Startet die Sitzung wie die Engine: Spracheinstellung, Systemsprache und
// WORK_BAR_LANGUAGE nach Wunsch.
const start = async (
  $: Parameters<TestBody>[0],
  on: On,
  settings: object = {},
  env: Record<string, string> = {},
) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__work-bar__progress' } }) as never)
  on('settings.read', () => ({ value: settings }) as never)
  on('env.get', (_, e) => ({ value: env[e.name] }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
}

// Die meisten Tests prüfen die deutschen Beschriftungen.
const german = async ($: Parameters<TestBody>[0], on: On) => {
  engine(on)
  await start($, on, { env: { WORK_BAR_LANGUAGE: 'de' } })
}

const turnEnd = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never

const filledCount = async (ui: { find: (q: never) => Promise<{ text?: string } | undefined> }) =>
  ((await ui.find({ type: 'Text', text: /^█+$/ } as never))?.text ?? '').length

test('ohne Arbeit zeigt die Mod keinen Balken, aber den Eingaben-Knopf', async ($, on) => {
  engine(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount(band(surface))
    expect(await ui.find({ type: 'Text', text: /[█░]/ })).toBeUndefined()
    expect(await ui.find({ type: 'Button' } as never)).toBeDefined()
    await ui.unmount()
  }
})

test('ohne Aufgabenliste füllt sich der Balken geschätzt und wird am Ende voll', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'mach was' } as never)
  for (let i = 0; i < 4; i++) await $.tool.call({ tool: 'Bash', command: 'true' })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount(band(surface))
    // 1 - 0.85^4 = 0.478 → 11 von 24 Feldern
    expect(await filledCount(ui)).toBe(11)
    expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
    await ui.unmount()
  }

  for (let i = 0; i < 40; i++) await $.tool.call({ tool: 'Bash', command: 'true' })
  const capped = await $.ui.mount(band('desktop'))
  // höchstens 95 % während der Arbeit → 23 von 24
  expect(await filledCount(capped)).toBe(23)
  await capped.unmount()

  await $.turn.complete(turnEnd)
  const done = await $.ui.mount(band('desktop'))
  expect(await filledCount(done)).toBe(24)
  expect((await done.find({ type: 'Text', text: /Fertig/ }))?.text).toContain('Fertig')
  await done.unmount()
})

test('mit Aufgabenliste zählen echte Prozent, der Abschluss ist ein eigener Schritt', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'fünf Aufgaben' } as never)
  for (let i = 1; i <= 5; i++) {
    await $.tool.call({ tool: 'TaskCreate', subject: `A${i}`, description: 'x' })
  }
  for (let i = 1; i <= 3; i++) {
    await $.tool.call({ tool: 'TaskUpdate', taskId: String(i), status: 'completed' })
  }

  for (const surface of SURFACES) {
    const ui = await $.ui.mount(band(surface))
    // 3 von 5 Aufgaben + Abschluss-Schritt = 3/6 = 50 %
    expect((await ui.find({ type: 'Text', text: /%/ }))?.text).toContain('50%')
    expect((await ui.find({ type: 'Text', text: /\(3\/5\)/ }))?.text).toContain('(3/5)')
    expect(await filledCount(ui)).toBe(12)
    await ui.unmount()
  }

  for (let i = 4; i <= 5; i++) {
    await $.tool.call({ tool: 'TaskUpdate', taskId: String(i), status: 'completed' })
  }
  const wrapUp = await $.ui.mount(band('desktop'))
  // alle Aufgaben fertig, Claude antwortet noch: 5/6 = 83 %
  expect((await wrapUp.find({ type: 'Text', text: /%/ }))?.text).toContain('83%')
  await wrapUp.unmount()

  await $.turn.complete(turnEnd)
  const done = await $.ui.mount(band('desktop'))
  expect((await done.find({ type: 'Text', text: /%/ }))?.text).toContain('100%')
  expect(await filledCount(done)).toBe(24)
  await done.unmount()
})

test('die nächste Nachricht setzt eine erledigte Liste zurück', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'eins' } as never)
  await $.tool.call({ tool: 'TaskCreate', subject: 'A', description: 'x' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '1', status: 'completed' })
  await $.turn.complete(turnEnd)

  await $.prompt.submit({ text: 'zwei' } as never)
  const ui = await $.ui.mount(band('desktop'))
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  expect(await filledCount(ui)).toBe(0)
  await ui.unmount()
})

const aborted = { answer: '', durationMs: 1, isAborted: true, turnId: 't2', reason: 'aborted' } as never

test('ein Abbruch ohne Liste zeigt "Abgebrochen" und bleibt beim erreichten Stand', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'mach was' } as never)
  for (let i = 0; i < 4; i++) await $.tool.call({ tool: 'Bash', command: 'true' })
  await $.turn.complete(aborted)

  for (const surface of SURFACES) {
    const ui = await $.ui.mount(band(surface))
    expect(await filledCount(ui)).toBe(11)
    expect((await ui.find({ type: 'Text', text: /Abgebrochen/ }))?.text).toContain('Abgebrochen')
    expect(await ui.find({ type: 'Text', text: /Fertig/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('ein Abbruch mit offener Liste zeigt "Abgebrochen", die nächste Nachricht räumt sie weg', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'drei Aufgaben' } as never)
  for (let i = 1; i <= 3; i++) {
    await $.tool.call({ tool: 'TaskCreate', subject: `A${i}`, description: 'x' })
  }
  await $.tool.call({ tool: 'TaskUpdate', taskId: '1', status: 'completed' })
  await $.turn.complete(aborted)

  const stopped = await $.ui.mount(band('desktop'))
  expect((await stopped.find({ type: 'Text', text: /\(1\/3\)/ }))?.text).toContain('Abgebrochen')
  await stopped.unmount()

  await $.prompt.submit({ text: 'was anderes' } as never)
  const fresh = await $.ui.mount(band('desktop'))
  expect(await fresh.find({ type: 'Text', text: /%/ })).toBeUndefined()
  expect(await fresh.find({ type: 'Text', text: /Abgebrochen|Pausiert/ })).toBeUndefined()
  await fresh.unmount()
})

test('arbeitet Claude an alten Aufgaben weiter, kommen sie mit TaskUpdate zurück', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'weiter' } as never)
  await $.tool.call({ tool: 'TaskUpdate', taskId: '7', status: 'in_progress', subject: 'Alt' })
  const ui = await $.ui.mount(band('desktop'))
  expect((await ui.find({ type: 'Text', text: /\(0\/1\)/ }))?.text).toContain('(0/1)')
  await ui.unmount()
})

const TOOL = 'mcp__work-bar__progress'

test('beim Start meldet die Mod ihr Werkzeug mit Anleitung an, ohne den Prompt zu ändern', async ($, on) => {
  engine(on)
  const registered: { name: string; description: string; isDeferred?: boolean }[] = []
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('tool.register', (_, e) => {
    registered.push(e as never)
    return { value: { tool: TOOL } } as never
  })
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'Hallo', scope: 'shared' as const }] }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  expect(registered.map(r => r.name)).toEqual(['progress'])
  expect(registered[0]?.isDeferred).toBe(false)
  expect(registered[0]?.description).toContain('"plan"')
  expect(registered[0]?.description).toContain('"done"')

  const composed = await $.prompt.compose({
    model: 'm',
    promptModel: 'm',
    surfaces: ['desktop'],
    tools: [TOOL],
    outputStyle: null,
    traits: [],
  } as never)
  expect(composed.sections.map(x => x.id)).toEqual(['intro'])
})

test('Claude meldet einen Plan und hakt Schritte ab', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'baue etwas' } as never)

  const planned = await $.tool.call({ tool: TOOL, plan: ['Lesen', 'Bauen', 'Testen'] } as never)
  expect(JSON.stringify(planned)).toContain('3 steps')

  for (const surface of SURFACES) {
    const ui = await $.ui.mount(band(surface))
    expect((await ui.find({ type: 'Text', text: /\(0\/3\)/ }))?.text).toContain('(0/3)')
    await ui.unmount()
  }

  await $.tool.call({ tool: TOOL, done: 'Lesen' } as never)
  await $.tool.call({ tool: TOOL, done: '2' } as never)
  const ui = await $.ui.mount(band('desktop'))
  // 2 von 3 Schritten + Abschluss = 2/4 = 50 %
  expect((await ui.find({ type: 'Text', text: /%/ }))?.text).toContain('50%')
  expect((await ui.find({ type: 'Text', text: /\(2\/3\)/ }))?.text).toContain('(2/3)')
  await ui.unmount()

  // Normal fertig: der vergessene letzte Haken zählt als erledigt.
  await $.turn.complete(turnEnd)
  const done = await $.ui.mount(band('desktop'))
  expect((await done.find({ type: 'Text', text: /\(3\/3\)/ }))?.text).toContain('Fertig')
  expect((await done.find({ type: 'Text', text: /%/ }))?.text).toContain('100%')
  await done.unmount()
})

test('ein unbekannter Schritt wird mit der Liste der Schritte abgelehnt', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B'] } as never)
  const wrong = await $.tool.call({ tool: TOOL, done: 'C' } as never)
  expect(JSON.stringify(wrong)).toContain('Unknown step')
  expect(JSON.stringify(wrong)).toContain('A, B')

  const noPlan = await $.tool.call({ tool: TOOL } as never)
  expect(JSON.stringify(noPlan)).toContain('plan')
})

test('ein neuer Plan behält erledigte Schritte mit gleichem Namen', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B'] } as never)
  await $.tool.call({ tool: TOOL, done: 'A' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B', 'C', 'D'] } as never)

  const ui = await $.ui.mount(band('desktop'))
  expect((await ui.find({ type: 'Text', text: /\(1\/4\)/ }))?.text).toContain('(1/4)')
  await ui.unmount()
})

const label = async (ui: { find: (q: never) => Promise<{ text?: string } | undefined> }) =>
  (await ui.find({ type: 'Text', text: /\(\d+\/\d+\)/ } as never))?.text ?? ''

test('Subagenten beenden den Balken nicht und zählen nicht mit', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'mit Subagent' } as never)
  for (let i = 0; i < 4; i++) await $.tool.call({ tool: 'Bash', command: 'true' })
  for (let i = 0; i < 10; i++) await $.tool.call({ tool: 'Bash', command: 'true', agentId: 'sub' } as never)
  await $.tool.call({ tool: 'TaskCreate', subject: 'Fremd', description: 'x', agentId: 'sub' } as never)
  await $.turn.complete({ ...(turnEnd as object), agentId: 'sub' } as never)

  const ui = await $.ui.mount(band('desktop'))
  expect(await filledCount(ui)).toBe(11)
  expect(await ui.find({ type: 'Text', text: /Fertig/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await ui.unmount()

  const ignored = await $.tool.call({ tool: TOOL, plan: ['X'], agentId: 'sub' } as never)
  expect(JSON.stringify(ignored)).toContain('Ignored')
})

test('eine Nachricht mitten in der Arbeit setzt den Balken nicht zurück', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'los' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B'] } as never)
  await $.tool.call({ tool: TOOL, done: 'A' } as never)
  await $.prompt.submit({ text: 'noch was', turnId: 't1' } as never)

  const ui = await $.ui.mount(band('desktop'))
  expect(await label(ui)).toContain('(1/2)')
  await ui.unmount()
})

test('ein eigener Plan hat Vorrang vor der Aufgabenliste', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'beides' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B'] } as never)
  await $.tool.call({ tool: 'TaskCreate', subject: 'Extra', description: 'x' })
  await $.tool.call({ tool: 'TodoWrite', todos: [{ content: 'T', activeForm: 'T', status: 'pending' }] } as never)

  const ui = await $.ui.mount(band('desktop'))
  expect(await label(ui)).toContain('(0/2)')
  await ui.unmount()
})

test('gleichnamige Schritte werden einzeln abgehakt und bleiben bei neuem Plan erhalten', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Testen', 'Bauen', 'Testen'] } as never)
  await $.tool.call({ tool: TOOL, done: 'Testen' } as never)
  const one = await $.ui.mount(band('desktop'))
  expect(await label(one)).toContain('(1/3)')
  await one.unmount()

  await $.tool.call({ tool: TOOL, done: 'Testen' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Testen', 'Bauen', 'Testen', 'Fertigmachen'] } as never)
  const two = await $.ui.mount(band('desktop'))
  expect(await label(two)).toContain('(2/4)')
  await two.unmount()
})

test('während der Arbeit steht der aktuelle Schritt hinter dem Balken', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Lesen', 'Code durchsehen', 'Testen'] } as never)
  await $.tool.call({ tool: TOOL, done: 'Lesen' } as never)
  const ui = await $.ui.mount(band('desktop'))
  expect(await label(ui)).toContain('(1/3) · Code durchsehen')
  await ui.unmount()

  await $.prompt.submit({ text: 'Liste' } as never)
  await $.tool.call({ tool: 'TaskCreate', subject: 'A', activeForm: 'Baue A', description: 'x' })
  await $.tool.call({ tool: 'TaskUpdate', taskId: '1', status: 'in_progress' })
  const list = await $.ui.mount(band('desktop'))
  expect(await label(list)).toContain('Baue A')
  await list.unmount()
})

test('auf schmalen Bildschirmen wird der Balken kürzer und der Text gekürzt', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Ein sehr langer Schrittname, der nicht passt', 'B'] } as never)
  await $.turn.complete(turnEnd)
  await $.prompt.submit({ text: 'y' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Ein sehr langer Schrittname, der nicht passt', 'B'] } as never)

  const ui = await $.ui.mount(band('terminal', 40))
  const bar = (await ui.find({ type: 'Text', text: /^░+$/ }))?.text ?? ''
  expect(bar.length).toBe(13)
  const tail = await label(ui)
  // Balken + Prozent + Rest + Knopf passen in 40 Spalten; der lange Name fällt weg.
  expect(tail).not.toContain('Ein sehr langer')
  expect(13 + ' 0% '.length + tail.length + '☰ Eingaben'.length + 6).toBeLessThanOrEqual(40)
  await ui.unmount()
})

test('eine neue Nachricht zeigt nicht den alten Text der Arbeitsanzeige', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'eins' } as never)
  await $.tool.call({ tool: 'Bash', command: 'true' })
  const spin = await $.ui.mount({
    plugin: 'work-bar',
    surface: 'desktop',
    component: 'Spinner',
    props: { message: 'Alter Text' },
  } as never)
  await spin.unmount()
  const before = await $.ui.mount(band('desktop'))
  expect((await before.find({ type: 'Text', text: /Alter Text/ }))?.text).toContain('Alter Text')
  await before.unmount()

  await $.turn.complete(turnEnd)
  await $.prompt.submit({ text: 'zwei' } as never)
  const after = await $.ui.mount(band('desktop'))
  expect(await after.find({ type: 'Text', text: /Alter Text/ })).toBeUndefined()
  expect((await after.find({ type: 'Text', text: /Arbeite/ }))?.text).toContain('Arbeite')
  await after.unmount()
})

const finished = async ($: Parameters<TestBody>[0]) => {
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: 'Bash', command: 'true' })
  await $.turn.complete(turnEnd)
}

test('WORK_BAR_LANGUAGE=en in den Einstellungen gilt auch bei deutschem System', async ($, on) => {
  engine(on)
  await start($, on, { language: 'german', env: { WORK_BAR_LANGUAGE: 'en' } }, { LANG: 'de_DE.UTF-8' })
  await finished($)
  const ui = await $.ui.mount(band('desktop'))
  expect((await ui.find({ type: 'Text', text: /Done/ }))?.text).toContain('Done')
  await ui.unmount()

  await $.prompt.submit({ text: 'y' } as never)
  await $.tool.call({ tool: 'Bash', command: 'true' })
  await $.turn.complete(aborted)
  const stopped = await $.ui.mount(band('desktop'))
  expect((await stopped.find({ type: 'Text', text: /Stopped/ }))?.text).toContain('Stopped')
  await stopped.unmount()
})

test('eine übrig gebliebene WORK_BAR_LANGUAGE im Prozess zählt nicht', async ($, on) => {
  engine(on)
  // Aus den Einstellungen gelöscht, im Prozess aber noch gesetzt.
  await start($, on, { language: 'german' }, { WORK_BAR_LANGUAGE: 'fr' })
  expect(await (async () => {
    await finished($)
    const ui = await $.ui.mount(band('desktop'))
    const found = (await ui.find({ type: 'Text', text: /Fertig/ }))?.text
    await ui.unmount()
    return found
  })()).toContain('Fertig')
})

const shows = async ($: Parameters<TestBody>[0], word: RegExp) => {
  await finished($)
  const ui = await $.ui.mount(band('desktop'))
  const found = (await ui.find({ type: 'Text', text: word }))?.text
  await ui.unmount()
  return found
}

test('ohne Vorgabe nimmt die Mod Claude Codes Spracheinstellung', async ($, on) => {
  engine(on)
  await start($, on, { language: 'german' }, { LANG: 'en_US.UTF-8' })
  expect(await shows($, /Fertig/)).toContain('Fertig')
})

test('ohne Einstellung nimmt die Mod die Systemsprache', async ($, on) => {
  engine(on)
  await start($, on, {}, { LANG: 'de_DE.UTF-8' })
  expect(await shows($, /Fertig/)).toContain('Fertig')
})

test('ohne deutsche Hinweise ist die Mod englisch', async ($, on) => {
  engine(on)
  await start($, on, {}, { LANG: 'C.UTF-8' })
  expect(await shows($, /Done/)).toContain('Done')
})

const abortedPlan = async ($: Parameters<TestBody>[0]) => {
  await $.prompt.submit({ text: 'los' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B', 'C'] } as never)
  await $.tool.call({ tool: TOOL, done: 'A' } as never)
  await $.turn.complete(aborted)
  await $.prompt.submit({ text: 'mach weiter' } as never)
}

test('ein unfertiger Plan bleibt über die nächste Nachricht stehen und lässt sich fortsetzen', async ($, on) => {
  await german($, on)
  await abortedPlan($)
  const carried = await $.ui.mount(band('desktop'))
  expect(await label(carried)).toContain('(1/3)')
  expect(await carried.find({ type: 'Text', text: /Abgebrochen/ })).toBeUndefined()
  await carried.unmount()

  await $.tool.call({ tool: TOOL, done: 'B' } as never)
  await $.turn.complete(turnEnd)
  const done = await $.ui.mount(band('desktop'))
  expect(await label(done)).toContain('(3/3) · Fertig')
  await done.unmount()
})

test('fasst Claude den alten Plan nicht an, verschwindet er am Ende', async ($, on) => {
  await german($, on)
  await abortedPlan($)
  await $.tool.call({ tool: 'Bash', command: 'true' })
  await $.turn.complete(turnEnd)
  const ui = await $.ui.mount(band('desktop'))
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /Fertig/ }))?.text).toContain('Fertig')
  await ui.unmount()
})

test('eine neue Aufgabenliste ersetzt einen alten Plan', async ($, on) => {
  await german($, on)
  await abortedPlan($)
  await $.tool.call({ tool: 'TaskCreate', subject: 'Neu', description: 'x' })
  const ui = await $.ui.mount(band('desktop'))
  expect(await label(ui)).toContain('(0/1)')
  await ui.unmount()
})

test('ein fertiger Plan verschwindet mit der nächsten Nachricht', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'los' } as never)
  await $.tool.call({ tool: TOOL, plan: ['A', 'B'] } as never)
  await $.tool.call({ tool: TOOL, done: 'A' } as never)
  await $.turn.complete(turnEnd)
  await $.prompt.submit({ text: 'was anderes' } as never)
  const ui = await $.ui.mount(band('desktop'))
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await ui.unmount()
})

test('weitere Sprachen: Systemsprache', async ($, on) => {
  engine(on)
  await start($, on, {}, { LANG: 'fr_FR.UTF-8' })
  expect(await shows($, /Terminé/)).toContain('Terminé')
})

test('weitere Sprachen: Einstellung in Landessprache', async ($, on) => {
  engine(on)
  await start($, on, { language: 'Español' }, { LANG: 'fr_FR.UTF-8' })
  expect(await shows($, /Listo/)).toContain('Listo')
})

test('WORK_BAR_LANGUAGE in den Einstellungen geht vor', async ($, on) => {
  engine(on)
  await start($, on, { language: 'german', env: { WORK_BAR_LANGUAGE: 'pt-BR' } }, { WORK_BAR_LANGUAGE: 'pl' })
  expect(await shows($, /Concluído/)).toContain('Concluído')
})

test('die Mod liest bei einer neuen Nachricht keine Einstellungen und Variablen', async ($, on) => {
  engine(on)
  let reads = 0
  on('session.start', (_, e) => ({ cwd: e.cwd }) as never)
  on('tool.register', () => ({ value: { tool: TOOL } }) as never)
  on('settings.read', () => {
    reads++
    return { value: {} } as never
  })
  on('env.get', () => {
    reads++
    return { value: undefined } as never
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  const atStart = reads
  for (let i = 0; i < 3; i++) await finished($)
  expect(reads).toBe(atStart)
})

test('eine unbekannte Spracheinstellung fällt auf die Systemsprache zurück', async ($, on) => {
  engine(on)
  await start($, on, { language: 'japanese' }, { LANG: 'it_IT.UTF-8' })
  expect(await shows($, /Fatto/)).toContain('Fatto')
})

test('eine unbekannte Systemsprache ist Englisch', async ($, on) => {
  engine(on)
  await start($, on, {}, { LANG: 'ja_JP.UTF-8' })
  expect(await shows($, /Done/)).toContain('Done')
})

test('die Systemsprache zählt zuerst aus den Einstellungen', async ($, on) => {
  engine(on)
  await start($, on, { env: { LANG: 'nl_NL.UTF-8' } }, { LANG: 'en_US.UTF-8' })
  expect(await shows($, /Klaar/)).toContain('Klaar')
})

test('LC_ALL aus den Einstellungen geht vor LANG aus dem System', async ($, on) => {
  engine(on)
  await start($, on, { env: { LC_ALL: 'pl_PL.UTF-8' } }, { LANG: 'de_DE.UTF-8' })
  expect(await shows($, /Gotowe/)).toContain('Gotowe')
})

test('eine leere Variable in den Einstellungen überdeckt die des Systems', async ($, on) => {
  engine(on)
  await start($, on, { env: { LANG: '' } }, { LANG: 'de_DE.UTF-8' })
  expect(await shows($, /Done/)).toContain('Done')
})

test('WORK_BAR_PROMPTS=off blendet den Knopf aus; ohne Balken bleibt die Zeile leer', async ($, on) => {
  engine(on)
  await start($, on, { env: { WORK_BAR_PROMPTS: 'off' } })
  const idle = await $.ui.mount(band('desktop'))
  expect(await idle.find({ type: 'Button' } as never)).toBeUndefined()
  expect(await idle.find({ type: 'Text', text: /[█░]/ })).toBeUndefined()
  await idle.unmount()

  await finished($)
  const done = await $.ui.mount(band('desktop'))
  expect(await done.find({ type: 'Button' } as never)).toBeUndefined()
  expect(await filledCount(done)).toBe(24)
  await done.unmount()
})

test('der Knopf ist in der Sprache beschriftet, und der Text lässt ihm Platz', async ($, on) => {
  await german($, on)
  await $.prompt.submit({ text: 'x' } as never)
  await $.tool.call({ tool: TOOL, plan: ['Ein sehr langer Schrittname, der ganz sicher nicht in die Zeile passt', 'B'] } as never)
  const ui = await $.ui.mount(band('desktop', 60))
  expect((await ui.find({ type: 'Button' } as never) as { text?: string } | undefined)?.text).toBe('☰ Eingaben')
  const bar = ((await ui.find({ type: 'Text', text: /^░+$/ }))?.text ?? '').length
  const tail = await label(ui)
  // Balken + Prozent + Text + Knopf (Beschriftung und Abstand) passen in 60 Spalten.
  expect(bar + ' 0% '.length + tail.length + '☰ Eingaben'.length + 6).toBeLessThanOrEqual(60)
  expect(tail).toContain('…')
  await ui.unmount()
})

test('die alte Variable PROGRESS_BAR_LANGUAGE gilt weiter', async ($, on) => {
  engine(on)
  await start($, on, { env: { PROGRESS_BAR_LANGUAGE: 'nl' } })
  expect(await shows($, /Klaar/)).toContain('Klaar')
})
