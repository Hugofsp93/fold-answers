import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

// rowTurn: drawn row id -> the prompt it answers. first: prompt -> its answer's first row.
type Turns = { rowTurn: Record<string, string>; first: Record<string, string> }

declare module 'claude-code' {
  interface PluginState {
    'fold-answers': { turns: Turns; folded: string[] }
  }
}

const turns = atom({ plugin: 'fold-answers', key: 'turns' } as const, { rowTurn: {}, first: {} })
const folded = atom({ plugin: 'fold-answers', key: 'folded' } as const, [])

const ANSWER_ROWS = ['AssistantMessage', 'ToolUse', 'ToolResult', 'ToolGroup']

export const register: Register = on => {
  let prompt: string | null = null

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
        await update($, turns, t => ({
          rowTurn: { ...t.rowTurn, ...Object.fromEntries(ids.map(id => [id, turn])) },
          first: turn in t.first ? t.first : { ...t.first, [turn]: head },
        }))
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
    const turn = t.rowTurn[key]

    if (turn === undefined) {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)
    const isFolded = (await read($, folded)).includes(turn)

    // Only the answer's first row carries the button; folded, the other rows draw nothing.
    if (key !== t.first[turn] || e.component === 'ToolResult') {
      return isFolded ? <Box /> : next(e)
    }

    const button = (
      <Button
        key={`fold-${turn}`}
        label={isFolded ? '▸ Show answer' : '▾ Collapse'}
        onPress={() => update($, folded, l => (l.includes(turn) ? l.filter(x => x !== turn) : [...l, turn]))}
      />
    )

    return isFolded ? (
      <Box>{button}</Box>
    ) : (
      <Box flexDirection="column">
        {button}
        {await next(e)}
      </Box>
    )
  })
}
