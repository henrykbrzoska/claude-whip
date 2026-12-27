import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Status } from '../types'

const NONE: Status = { kind: 'none' }
const frame = atom({ plugin: 'whip', key: 'frame' } as const, 0)
const status = atom({ plugin: 'whip', key: 'status' } as const, NONE)

// Frame 0 is the whip at rest; the last one lands with the crack in the sound.
const FRAMES = ['', '~', '~~~~', '~~~~~~~~--', '~~~~~~~~--* CRACK!']
const FRAME_MS = 80

// The same steps drawn as a whip for surfaces with Svg (desktop, editor,
// mobile): a handle, then the lash rising, unrolling and snapping straight.
const W = 180
const H = 56
const LASHES = [
  'M34 30 Q44 50 26 52',
  'M34 30 Q52 2 76 16',
  'M34 30 Q78 -4 120 24',
  'M34 30 Q100 18 160 28',
  'M34 30 Q100 22 160 28',
]

function whipSvg(step: number) {
  const lash = LASHES[step] ?? LASHES[0]
  const isCrack = step === LASHES.length - 1
  const burst = isCrack
    ? '<g stroke="#f5a623" stroke-width="2.5" stroke-linecap="round">' +
      [0, 45, 90, 135, 180, 225, 270, 315]
        .map(a => {
          const r = (a * Math.PI) / 180
          const x1 = 160 + Math.cos(r) * 5
          const y1 = 28 + Math.sin(r) * 5
          const x2 = 160 + Math.cos(r) * 14
          const y2 = 28 + Math.sin(r) * 14
          return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`
        })
        .join('') +
      '</g><text x="118" y="54" font-family="sans-serif" font-size="11" font-weight="700" fill="#d0021b">CRACK!</text>'
    : ''

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    '<rect x="4" y="27" width="30" height="7" rx="3" fill="#6b3e1f" transform="rotate(-18 34 30)"/>' +
    '<rect x="4" y="27" width="8" height="7" rx="2" fill="#3d2210" transform="rotate(-18 34 30)"/>' +
    `<path d="${lash}" fill="none" stroke="#2b1a0e" stroke-width="3" stroke-linecap="round"/>` +
    burst +
    '</svg>'
  )
}
const HOLD_MS = 700

const ORDER =
  'The user pressed the Whip button: stop analysing and act. ' +
  'Finish the current task by the shortest correct path, without more ' +
  'exploration than the next step needs. Still run the checks the task ' +
  'requires, and stop only if you are truly blocked.'

const QUESTION =
  'Side question, as with /btw; it changes nothing in the task. Give a status ' +
  'of the current work in at most three short plain-text lines: what is done, ' +
  'what is under way, what is left or blocking. Say only what the conversation ' +
  'shows, and do not guess a finish time. You have no tools here: answer ' +
  "straight away, without thinking it over, in the user's language."

let isCracking = false
// The number of the latest question; an answer to an older one is dropped.
let asked = 0
const running = new Map<string, string>()

async function animate($: EngineInterface) {
  if (isCracking) {
    return
  }

  isCracking = true
  void $.audio.play({ asset: 'sounds/crack.wav' }).catch(() => {})

  try {
    for (let i = 1; i < FRAMES.length; i += 1) {
      await update($, frame, () => i)
      await $.clock.sleep(FRAME_MS)
    }

    await $.clock.sleep(HOLD_MS)
  } finally {
    await update($, frame, () => 0)
    isCracking = false
  }
}

async function ask($: EngineInterface) {
  asked += 1
  const mine = asked
  const tools = [...new Set(running.values())].join(', ')
  const prompt = tools ? `${QUESTION}\nTools running now: ${tools}.` : QUESTION
  await update($, status, (): Status => ({ kind: 'asking' }))
  let answer: Status

  try {
    // No `effort`: a level of its own can cost a rewrite of the whole cache.
    const reply = await $.model.fork({ prompt })

    if (reply.isAnswered) {
      answer = { kind: 'answer', text: reply.text.trim() }
    } else if (reply.reason === 'nothing-to-fork') {
      answer = {
        kind: 'failed',
        reason: `available once the first turn has ended${tools ? `; running now: ${tools}` : ''}`,
      }
    } else {
      answer = { kind: 'failed', reason: reply.reason }
    }
  } catch (error) {
    answer = { kind: 'failed', reason: String(error) }
  }

  if (mine === asked) {
    await update($, status, () => answer)
  }
}

export const register: Register = on => {
  // A reload in the middle of a press would leave its state on show.
  on('session.start', async ($, e, next) => {
    await update($, frame, () => 0)
    await update($, status, () => NONE)

    return next(e)
  })

  // The side question sees the conversation as last sent, so not the tools
  // under way: they are named to it.
  on('tool.call', async ($, e, next) => {
    running.set(e.tool_use_id, e.tool)

    try {
      return await next(e)
    } finally {
      running.delete(e.tool_use_id)
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const { isWorking } = e.props
    const step = await read($, frame)
    const now = await read($, status)

    const crack = async () => {
      if (now.kind === 'asking') {
        return
      }

      if (isWorking) {
        // Enters the running turn at its next step; no tool is interrupted.
        void $.prompt
          .submit({ text: ORDER, wait: false })
          .catch(() => $.ui.toast('The whip missed: the message was not sent'))
      }

      await Promise.all([animate($), ask($)])
    }

    const hide = async () => {
      asked += 1
      await update($, status, () => NONE)
    }

    return (
      <Box flexDirection="column">
        {now.kind === 'answer' && <Text>{now.text}</Text>}
        {now.kind === 'failed' && <Text dimColor>No status: {now.reason}</Text>}
        <Box gap="sm" justifyContent="flex-end">
          {step > 0 &&
            ('Svg' in ui ? (
              <ui.Svg source={whipSvg(step)} alt={FRAMES[step] ?? 'whip'} width={W} height={H} />
            ) : (
              <Box mono>
                <Text bold={step === FRAMES.length - 1}>{FRAMES[step] ?? ''}</Text>
              </Box>
            ))}
          {now.kind === 'asking' && <Text dimColor>Asking for status...</Text>}
          {now.kind !== 'none' && <Button key="hide" label="Hide" onPress={hide} />}
          <Button key="crack" label="Whip" hotkey="w" onPress={crack} />
        </Box>
      </Box>
    )
  })
}
