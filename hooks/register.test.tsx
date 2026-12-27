import { expect, test } from 'claude-code/testing'

const band = (isWorking: boolean) =>
  ({
    plugin: 'whip',
    component: 'AbovePrompt',
    surface: 'desktop',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking,
      maxRows: 10,
      bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 9 },
      view: {},
    },
  }) as const

const USAGE = {
  input_tokens: 1,
  output_tokens: 1,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

test('a press while Claude works sends the order and shows a status', async ($, on) => {
  const sent: { text: string; wait?: boolean }[] = []
  const played: unknown[] = []
  const asked: string[] = []
  on('clock.sleep', () => ({ value: undefined }))
  on('audio.play', (_, e) => {
    played.push(e.clip)

    return { value: undefined }
  })
  on('prompt.submit', (_, e) => {
    sent.push({ text: e.text, wait: e.wait })

    return { text: e.text }
  })
  on('model.fork', (_, e) => {
    asked.push(e.prompt)

    return { value: { isAnswered: true, text: 'Tests are running', usage: USAGE } }
  })

  const ui = await $.ui.mount(band(true))
  await ui.press({ key: 'crack' })

  expect(sent.length).toBe(1)
  expect(sent[0]?.wait).toBe(false)
  expect(sent[0]?.text).toMatch(/stop analysing/)
  expect(asked.length).toBe(1)
  expect(played).toEqual([{ asset: 'sounds/crack.wav' }])
  expect(await ui.find({ type: 'Text', text: /Tests are running/ })).toBeDefined()

  await ui.press({ key: 'hide' })
  expect(await ui.find({ type: 'Text', text: /Tests are running/ })).toBeUndefined()
  await ui.unmount()
})

test('a press while Claude is idle only asks, and says why there is no status', async ($, on) => {
  const sent: string[] = []
  on('clock.sleep', () => ({ value: undefined }))
  on('audio.play', () => ({ value: undefined }))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)

    return { text: e.text }
  })
  on('model.fork', () => ({
    value: { isAnswered: false, reason: 'nothing-to-fork', usage: USAGE },
  }))

  const ui = await $.ui.mount(band(false))
  await ui.press({ key: 'crack' })

  expect(sent).toEqual([])
  expect(await ui.find({ type: 'Text', text: /first turn has ended/ })).toBeDefined()
  await ui.unmount()
})
