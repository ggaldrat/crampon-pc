import { describe, it, expect, vi } from 'vitest'
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: vi.fn() }))
import { CRAMPON_TOOL_DEFINITIONS, executeCramponTool, isCramponTool, withNotes } from '../tools'
import { withCramponNotes } from '@/lib/custom-chat-transport'
import type { UIMessage } from 'ai'

// Le fond (tri, calculatrice, Wikipédia…) est testé dans crampon-commun ;
// ici, le branchement propre au PC.
describe('Crampon PC : outils du code commun', () => {
  it('propose les trois outils communs, avec leurs descriptions', () => {
    expect(Object.keys(CRAMPON_TOOL_DEFINITIONS).sort()).toEqual(['calculate', 'datetime', 'wikipedia'])
    expect(CRAMPON_TOOL_DEFINITIONS.wikipedia.inputSchema).toMatchObject({ required: ['query'] })
    expect(isCramponTool('web_search')).toBe(false)
  })

  it('exécute la calculatrice et rend une erreur lisible', async () => {
    expect(await executeCramponTool('calculate', { expression: '15 % de 80' })).toEqual({ content: '(15/100) * 80 = 12' })
    expect((await executeCramponTool('calculate', { expression: 'pleuvoir' })).error).toContain('answer the user directly')
  })

  it('passe par le réseau fourni pour Wikipédia', async () => {
    const f = vi.fn().mockResolvedValue({ query: { pages: [{ title: 'Pompe', extract: 'Une pompe…', index: 1 }] } })
    expect((await executeCramponTool('wikipedia', { query: 'pompe' }, f)).content).toContain('Pompe')
  })
})

describe('Crampon PC : renseignements d’office', () => {
  it('vont en tête du dernier message de la personne, sans toucher au reste', () => {
    const messages = [
      { id: '1', role: 'user', parts: [{ type: 'text', text: 'Salut' }] },
      { id: '2', role: 'assistant', parts: [{ type: 'text', text: 'Salut !' }] },
      { id: '3', role: 'user', parts: [{ type: 'text', text: 'Quelle heure à Tokyo ?' }] },
    ] as UIMessage[]
    const out = withCramponNotes(messages, ['Current date and time in tokyo…'])
    expect((out[2].parts[0] as { text: string }).text).toBe(withNotes('Quelle heure à Tokyo ?', ['Current date and time in tokyo…']))
    expect(out[0]).toBe(messages[0])
    expect((messages[2].parts[0] as { text: string }).text).toBe('Quelle heure à Tokyo ?')
  })

  it('rien à ajouter : messages inchangés', () => {
    const messages = [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'Salut' }] }] as UIMessage[]
    expect(withCramponNotes(messages, [])).toBe(messages)
  })
})
