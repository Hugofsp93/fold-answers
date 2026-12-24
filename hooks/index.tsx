import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

// rowTurn: drawn row id -> the prompt it answers. first: prompt -> its answer's first row.
// time: prompt -> "HH:MM" its answer started.
type Turns = { rowTurn: Record<string, string>; first: Record<string, string>; time: Record<string, string> }

declare module 'claude-code' {
  interface PluginState {
    'fold-answers': { turns: Turns; folded: string[] }
  }
}

const turns = atom({ plugin: 'fold-answers', key: 'turns' } as const, { rowTurn: {}, first: {}, time: {} })
const folded = atom({ plugin: 'fold-answers', key: 'folded' } as const, [])

const ANSWER_ROWS = ['AssistantMessage', 'ToolUse', 'ToolResult', 'ToolGroup']

// After a phone message with 2+ images, Remote Control draws some rows with the id's last group
// zeroed (…-8c60-000000000000 for …-8c60-592095479db6): match those by the first 24 characters.
const ZEROED = /-0{12}$/
const sameRow = (stored: string | undefined, drawn: string) =>
  stored === drawn || (stored !== undefined && ZEROED.test(drawn) && stored.startsWith(drawn.slice(0, 24)))
const find = <T,>(map: Record<string, T>, drawn: string): T | undefined =>
  map[drawn] ?? Object.entries(map).find(([k]) => k !== drawn && sameRow(k, drawn))?.[1]

const showTimes = async ($: EngineInterface) => (await $.store.get('timestamps')) !== 'off'

export const register: Register = on => {
  let prompt: string | null = null

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'fold-answers',
      description: 'Show or hide the time on each answer',
      argumentHint: 'timestamps on|off',
    })
    return next(e)
  })

  on('command.run', { command: 'fold-answers' }, async ($, e) => {
    const [what, value] = e.args.trim().split(/\s+/)

    if (what !== 'timestamps' || (value !== 'on' && value !== 'off')) {
      return { text: `Usage: /fold-answers timestamps on|off (now ${(await showTimes($)) ? 'on' : 'off'})` }
    }

    await $.store.set('timestamps', value)
    $.ui.invalidate('ui.render')
    return { text: `timestamps ${value}` }
  })

  on('session.append', async ($, e, next) => {
    const stored = await next(e)

    if (e.agentId !== undefined || e.message.isMeta) {
      return stored
    }

    if (e.message.type === 'user' && e.origin.kind === 'composer') {
      prompt = e.uuid
    } else if (e.message.type === 'assistant' && prompt !== null) {
      const turn = prompt
      // Text draws under the row's uuid, a tool call under its tool_use id.
      const ids = e.message.content.flatMap<string>(b =>
        b.type === 'text' ? [e.uuid] : b.type === 'tool_use' && typeof b.id === 'string' ? [b.id] : [],
      )

      const head = ids[0]

      if (head !== undefined) {
        const isNew = !(turn in (await read($, turns)).first)
        const hhmm = new Date().toTimeString().slice(0, 5)
        // Kept with the conversation, so a reopened session keeps its buttons and times.
        await update(
          $,
          turns,
          t => ({
            rowTurn: { ...t.rowTurn, ...Object.fromEntries(ids.map(id => [id, turn])) },
            first: isNew ? { ...t.first, [turn]: head } : t.first,
            time: isNew ? { ...t.time, [turn]: hhmm } : t.time,
          }),
          { lasts: 'transcript' },
        )
      }
    }

    return stored
  })

  on('ui.render', async ($, e, next) => {
    if (!ANSWER_ROWS.includes(e.component)) {
      return next(e)
    }

    const key = e.component === 'ToolGroup' ? (e.props.calls[0]?.tool_use_id ?? e.requestId) : e.requestId
    const t = await read($, turns)
    const turn = find(t.rowTurn, key)

    if (turn === undefined) {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const isFolded = (await read($, folded)).includes(turn)

    // Only the answer's first row carries the button; folded, the other rows draw nothing.
    if (!sameRow(t.first[turn], key) || e.component === 'ToolResult') {
      return isFolded ? <Box /> : next(e)
    }

    const button = (
      <Button
        key={`fold-${turn}`}
        label={isFolded ? '▸ Show answer' : '▾ Collapse'}
        onPress={() => update($, folded, l => (l.includes(turn) ? l.filter(x => x !== turn) : [...l, turn]))}
      />
    )

    const time = (await showTimes($)) ? t.time?.[turn] : undefined
    const header = (
      <Box>
        {button}
        {time !== undefined && (
          <Box marginLeft={2}>
            <Text color="inactive">{time}</Text>
          </Box>
        )}
      </Box>
    )

    return isFolded ? (
      header
    ) : (
      <Box flexDirection="column">
        {header}
        {await next(e)}
      </Box>
    )
  })
}
