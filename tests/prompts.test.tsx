import { expect, test } from 'claude-code/testing'

const SURFACES = ['terminal', 'desktop'] as const

test('Eingaben: der Knopf über dem Eingabefeld wird gezeichnet', async $ => {
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({
      plugin: 'work-bar',
      surface,
      component: 'AbovePrompt',
      props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
    } as never)
    expect(await ui.find({ type: 'Button' } as never)).toBeDefined()
    await ui.unmount()
  }
})

test('Eingaben: das Fenster zeichnet sich auch ohne Nachrichten', async $ => {
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({
      plugin: 'work-bar',
      surface,
      component: 'Pane',
      requestId: 'work-bar-prompts',
      props: {},
    } as never)
    expect((await ui.find({ type: 'Text', text: /prompts|Nachrichten/ } as never))?.text).toMatch(/prompts|Nachrichten/)
    await ui.unmount()
  }
})

test('Eingaben: deine Nachrichten stehen in der Liste, fremde und Zusammenfassungen nicht', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('session.messages', () => ({
    value: [
      { role: 'user', text: 'This session is being continued from a previous conversation …', toolUses: [] },
      { role: 'user', text: 'Erste Frage', toolUses: [] },
      { role: 'assistant', text: 'Antwort', toolUses: [] },
      { role: 'user', text: '<system-reminder>x</system-reminder>', toolUses: [] },
      { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 't', text: 'r', isError: false }] },
      { role: 'user', text: 'Zweite Frage', toolUses: [] },
    ],
  }) as never)
  on('command.run', () => ({ text: '' }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  await $.command.run({ command: 'eingaben' } as never)
  const ui = await $.ui.mount({ plugin: 'work-bar', surface: 'desktop', component: 'Pane', requestId: 'work-bar-prompts', props: {} } as never)
  expect((await ui.find({ type: 'Text', text: /2 prompts|2 Nachrichten/ } as never))?.text).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /Erste Frage/ } as never)).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /Zweite Frage/ } as never)).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /continued|system-reminder/ } as never)).toBeUndefined()
  await ui.unmount()
})

test('Eingaben: angehängte Systemhinweise werden entfernt, nur dein Text bleibt', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('clock.now', () => ({ value: 0 }) as never)
  on('session.messages', () => ({
    value: [
      { role: 'user', text: '<system-reminder>\nThe user started this session without choosing a project folder …\n</system-reminder>\n\nFühre 5 kurze Befehle aus.', toolUses: [] },
      { role: 'user', text: '<system-reminder>nur ein Hinweis</system-reminder>', toolUses: [] },
    ],
  }) as never)
  on('command.run', () => ({ text: '' }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  await $.prompt.submit({ text: '<system-reminder>x</system-reminder>\nZweite Frage' } as never)
  await $.command.run({ command: 'eingaben' } as never)
  const ui = await $.ui.mount({ plugin: 'work-bar', surface: 'desktop', component: 'Pane', requestId: 'work-bar-prompts', props: {} } as never)
  expect(await ui.find({ type: 'Button', text: /Führe 5 kurze Befehle aus/ } as never)).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /Zweite Frage/ } as never)).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /system-reminder|project folder|Hinweis/ } as never)).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /2 prompts|2 Nachrichten/ } as never))?.text).toBeDefined()
  await ui.unmount()
})

test('Eingaben: beim Ausklappen steht Claudes abschließende Antwort dabei', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('session.messages', () => ({
    value: [
      { role: 'user', text: 'Erste Frage', toolUses: [] },
      { role: 'assistant', text: 'Ich schaue nach …', toolUses: [] },
      { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 't', text: 'r', isError: false }] },
      { role: 'assistant', text: 'Die **Antwort** auf die erste Frage.', toolUses: [] },
      { role: 'user', text: 'Zweite Frage', toolUses: [] },
      { role: 'assistant', text: Array.from({ length: 30 }, (_, i) => `Zeile ${i + 1}`).join('\n'), toolUses: [] },
      { role: 'user', text: 'Dritte Frage', toolUses: [] },
    ],
  }) as never)
  on('command.run', () => ({ text: '' }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  await $.command.run({ command: 'eingaben' } as never)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'work-bar', surface, component: 'Pane', requestId: 'work-bar-prompts', props: {} } as never)
    await ui.press({ key: 'row:0' } as never)
    const md = JSON.stringify(await ui.find({ type: 'Markdown', text: /erste Frage\./ } as never))
    expect(md).toContain('Antwort')
    expect(md).not.toContain('Ich schaue nach')
    await ui.press({ key: 'row:1' } as never)
    // Lange Antworten erst gekürzt, mit Knopf für die ganze Antwort.
    expect(JSON.stringify(await ui.find({ type: 'Markdown', text: /Zeile 15/ } as never))).not.toContain('Zeile 16')
    await ui.press({ key: 'whole:1' } as never)
    expect(JSON.stringify(await ui.find({ type: 'Markdown', text: /Zeile 30/ } as never))).toContain('Zeile 30')
    await ui.press({ key: 'row:2' } as never)
    expect(await ui.find({ type: 'Text', text: /no answer|keine Antwort/ } as never)).toBeDefined()
    await ui.press({ key: 'row:2' } as never)
    await ui.unmount()
  }
})

test('Eingaben: ein offenes Fenster liest nach jeder Antwort neu', async ($, on) => {
  const rows: { role: 'user' | 'assistant'; text: string; toolUses: never[] }[] = [
    { role: 'user', text: 'Erste Frage', toolUses: [] },
    { role: 'assistant', text: 'Erste Antwort', toolUses: [] },
  ]
  let reads = 0
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('session.messages', () => {
    reads++
    return { value: [...rows] } as never
  })
  on('command.run', () => ({ text: '' }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  const turnEnd = { answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as never

  await $.command.run({ command: 'eingaben' } as never)
  rows.push({ role: 'user', text: 'Zweite Frage', toolUses: [] }, { role: 'assistant', text: 'Zweite Antwort', toolUses: [] })
  await $.turn.complete(turnEnd)

  const ui = await $.ui.mount({ plugin: 'work-bar', surface: 'desktop', component: 'Pane', requestId: 'work-bar-prompts', props: {} } as never)
  await ui.press({ key: 'row:1' } as never)
  expect(JSON.stringify(await ui.find({ type: 'Markdown', text: /Zweite Antwort/ } as never))).toContain('Zweite Antwort')
  await ui.unmount()

})

test('Eingaben: ohne offenes Fenster liest die Mod den Verlauf nie', async ($, on) => {
  let reads = 0
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('session.messages', () => {
    reads++
    return { value: [] } as never
  })
  await $.prompt.submit({ text: 'Frage' } as never)
  await $.turn.complete({ answer: 'ok', durationMs: 1, isAborted: false, turnId: 't', reason: 'answer' } as never)
  expect(reads).toBe(0)
})

test('Eingaben: lange Absätze werden auch nach Länge gekürzt', async ($, on) => {
  const paragraph = Array.from({ length: 200 }, (_, i) => `wort${i}`).join(' ')
  const long = [paragraph, paragraph, 'ENDE'].join('\n')
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('session.messages', () => ({
    value: [
      { role: 'user', text: 'Frage', toolUses: [] },
      { role: 'assistant', text: long, toolUses: [] },
      { role: 'user', text: 'Code', toolUses: [] },
      { role: 'assistant', text: ['```', ...Array.from({ length: 30 }, (_, i) => `x${i}`), '```'].join('\n'), toolUses: [] },
    ],
  }) as never)
  on('command.run', () => ({ text: '' }) as never)
  on('ui.open', () => ({ value: { isPlaced: true } }) as never)
  await $.command.run({ command: 'eingaben' } as never)
  const ui = await $.ui.mount({ plugin: 'work-bar', surface: 'desktop', component: 'Pane', requestId: 'work-bar-prompts', props: {} } as never)
  await ui.press({ key: 'row:0' } as never)
  const short = ((await ui.find({ type: 'Markdown', text: /wort0/ } as never)) as { props?: { text?: string } } | undefined)?.props?.text ?? ''
  expect(short.length).toBeLessThanOrEqual(1500 + 2)
  expect(short).not.toContain('ENDE')
  expect(short.endsWith('…')).toBe(true)
  expect(await ui.find({ type: 'Button', text: /Whole answer|Ganze Antwort/ } as never)).toBeDefined()
  await ui.press({ key: 'row:1' } as never)
  const code = ((await ui.find({ type: 'Markdown', text: /x0/ } as never)) as { props?: { text?: string } } | undefined)?.props?.text ?? ''
  // Der angefangene Codeblock ist geschlossen.
  expect((code.match(/^```/gm) ?? []).length % 2).toBe(0)
  await ui.unmount()
})
