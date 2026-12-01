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
