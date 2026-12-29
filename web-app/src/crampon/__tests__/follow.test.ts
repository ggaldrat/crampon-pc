import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

vi.mock('@janhq/core', () => ({ AppEvent: {}, events: { on: vi.fn(), off: vi.fn() } }))
vi.mock('@/hooks/useModelProvider', () => ({ useModelProvider: { getState: () => ({}) } }))
vi.mock('../reports', () => ({ cramponReport: vi.fn() }))
vi.mock('@/hooks/useServiceHub', () => ({ getServiceHub: () => ({}) }))

import { decide, ruleModelIds } from '../follow'
import { parseRules } from '../rules'

const rules = parseRules(
  readFileSync(resolve(__dirname, '../../../../src-tauri/src/core/crampon/rules.pc.v1.json'), 'utf8')
)!
const PETIT = { ramGb: 7.6, vramGb: 0 }
const LFM3 = 'LiquidAI/LFM3-1_7B-Q4_K_M'
const MINICPM = 'openbmb/MiniCPM5-1B-Q4_K_M'

describe('Crampon 0.13 : le modèle suit la tête de gamme', () => {
  it('ne fait rien quand le modèle choisi est déjà la tête', () => {
    expect(decide(rules, PETIT, LFM3, [], []).action).toBe('none')
  })

  it('passe à la tête quand le modèle choisi vient des règles', () => {
    const d = decide(rules, PETIT, MINICPM, [], [])
    expect(d).toMatchObject({ action: 'switch', modelId: LFM3, key: 'lfm3-1.7b' })
  })

  it('suit aussi un ancien modèle des règles qui en est sorti', () => {
    const ancien = 'LiquidAI/LFM2_5-1_2B-Thinking-Q4_K_M'
    expect(decide(rules, PETIT, ancien, [], []).action).toBe('none')
    expect(decide(rules, PETIT, ancien, [], [ancien]).action).toBe('switch')
  })

  it('ne remplace jamais un modèle importé à la main', () => {
    expect(decide(rules, PETIT, 'moi/mon-modele', [], []).action).toBe('none')
  })

  it("ne revient pas à un modèle jugé trop lent ici", () => {
    expect(decide(rules, PETIT, MINICPM, ['lfm3-1.7b'], []).action).toBe('none')
  })

  it("ne fait rien avant l'accueil", () => {
    expect(decide(rules, PETIT, undefined, [], []).action).toBe('none')
  })

  it('connaît les identifiants des modèles des règles', () => {
    expect(ruleModelIds(rules)).toContain(LFM3)
  })
})
