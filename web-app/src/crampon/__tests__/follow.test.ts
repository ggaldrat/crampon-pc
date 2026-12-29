import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { updateTarget } from '@crampon/commun'

vi.mock('@janhq/core', () => ({ AppEvent: {}, events: { on: vi.fn(), off: vi.fn() }, EngineManager: {} }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@/hooks/useModelProvider', () => ({ useModelProvider: { getState: () => ({}) } }))
vi.mock('@/hooks/useAppState', () => ({ useAppState: { getState: () => ({}) } }))
vi.mock('../reports', () => ({ cramponReport: vi.fn() }))
vi.mock('@/hooks/useServiceHub', () => ({ getServiceHub: () => ({}) }))

import { noConversationOpen, updateInputs } from '../follow'
import { parseRules } from '../rules'

const rules = parseRules(
  readFileSync(resolve(__dirname, '../../../../src-tauri/src/core/crampon/rules.pc.v1.json'), 'utf8')
)!
const PETIT = { ramGb: 7.6, vramGb: 0 }
const LFM3 = 'LiquidAI/LFM3-1_7B-Q4_K_M'
const MINICPM = 'openbmb/MiniCPM5-1B-Q4_K_M'
const cible = (current: string | undefined, excluded: string[] = [], failed: string[] = []) =>
  updateTarget(updateInputs(rules, PETIT, current, excluded, failed))

describe('Crampon 0.13 : remplacement automatique (règle commune)', () => {
  it('donne la gamme de la machine dans l’ordre des règles', () => {
    expect(updateInputs(rules, PETIT, LFM3, [], []).tier).toEqual([LFM3, MINICPM])
  })
  it('ne fait rien quand le modèle choisi est déjà la tête', () => {
    expect(cible(LFM3)).toBeNull()
  })
  it('passe à la tête depuis un autre modèle, même sorti des règles', () => {
    expect(cible(MINICPM)).toBe(LFM3)
    expect(cible('LiquidAI/LFM2_5-1_2B-Thinking-Q4_K_M')).toBe(LFM3)
  })
  it('ne revient pas à un modèle trop lent ou échoué ici', () => {
    expect(cible(MINICPM, ['lfm3-1.7b'])).toBeNull()
    expect(cible(MINICPM, [], [LFM3])).toBeNull()
  })
  it("ne fait rien avant l'accueil", () => {
    expect(cible(undefined)).toBeNull()
  })
  it('attend qu’aucune conversation ne soit ouverte', () => {
    expect(noConversationOpen('/', 0)).toBe(true)
    expect(noConversationOpen('/threads/abc', 0)).toBe(false)
    expect(noConversationOpen('/', 1)).toBe(false)
  })
})
