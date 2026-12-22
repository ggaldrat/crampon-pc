import { toolCallChip, type ToolName } from '@crampon/commun'
import { isCramponTool } from '@/crampon/tools'

type ToolPartShape = { type: string; input?: unknown; output?: unknown }

const outputText = (output: unknown): string | undefined => {
  if (typeof output === 'string') return output
  const o = output as { content?: unknown } | undefined
  if (typeof o?.content === 'string') return o.content
  if (Array.isArray(o?.content)) {
    const first = o.content.find(
      (c: unknown): c is { text: string } =>
        typeof (c as { text?: unknown })?.text === 'string'
    )
    return first?.text
  }
  return undefined
}

/**
 * Titre d'une trace d'outils de Crampon une fois finie, à la place de
 * « Worked for 18s » : « Calculator · 80 * 15% = 12 ». `undefined` si la trace
 * contient autre chose qu'un outil de Crampon.
 */
export function cramponTraceTitle(parts: ToolPartShape[]): string | undefined {
  if (parts.length === 0) return undefined
  const chips: string[] = []
  for (const part of parts) {
    const name = part.type.replace(/^tool-/, '')
    if (!isCramponTool(name)) return undefined
    chips.push(
      toolCallChip(
        name as ToolName,
        part.input as Record<string, unknown> | undefined,
        outputText(part.output)
      )
    )
  }
  return chips.join(' · ')
}
