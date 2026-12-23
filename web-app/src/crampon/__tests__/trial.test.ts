import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const hoisted = vi.hoisted(() => ({
  pull: vi.fn(),
  select: vi.fn(),
  handlers: {} as Record<string, (p: { modelId: string }) => void>,
}))
vi.mock('@janhq/core', () => ({
  AppEvent: { onModelImported: 'onModelImported' },
  events: {
    on: (n: string, h: (p: { modelId: string }) => void) => (hoisted.handlers[n] = h),
    off: vi.fn(),
  },
}))
vi.mock('@/hooks/useModelProvider', () => ({
  useModelProvider: { getState: () => ({ selectModelProvider: hoisted.select }) },
}))
vi.mock('../reports', () => ({ cramponReport: vi.fn() }))
vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({ models: () => ({ pullModelWithMetadata: hoisted.pull }) }),
}))

import { recordTrialSpeed, ruleKeyFor, useCramponTrial } from '../trial'
import { useCramponModel } from '../useCramponModel'
import { parseRules } from '../rules'

const rules = parseRules(
  readFileSync(resolve(__dirname, '../../../../src-tauri/src/core/crampon/rules.pc.v1.json'), 'utf8')
)!
const LFM3 = 'LiquidAI/LFM3-1_7B-Q4_K_M'

describe('Crampon : essai du modèle', () => {
  beforeEach(() => {
    hoisted.pull.mockReset()
    hoisted.select.mockReset()
    useCramponTrial.setState({ speeds: {}, offered: [], excluded: [] })
    useCramponModel.setState({ rules, machine: { ramGb: 7.6, vramGb: 0 } })
  })

  it('retrouve le modèle des règles à partir de son identifiant', () => {
    expect(ruleKeyFor(rules, LFM3)).toBe('lfm3-1.7b')
    expect(ruleKeyFor(rules, 'quelqu-un/autre')).toBeNull()
  })

  it('passe seul, une fois, au modèle suivant si LFM3 écrit sous 3,5 tokens/s', async () => {
    for (const v of [3.1, 3.3, 3.2, 3.0]) await recordTrialSpeed(LFM3, { tokenSpeed: v, tokenCount: 60 })
    expect(hoisted.pull).toHaveBeenCalledTimes(1)
    const nextId = hoisted.pull.mock.calls[0][0]
    expect(useCramponTrial.getState().excluded).toEqual(['lfm3-1.7b'])
    expect(hoisted.select).not.toHaveBeenCalled()
    hoisted.handlers['onModelImported']({ modelId: nextId })
    expect(hoisted.select).toHaveBeenCalledWith('llamacpp', nextId)
  })

  it('continue de noter la vitesse d\'un modèle déjà jugé lent (About)', async () => {
    useCramponTrial.setState({ offered: [LFM3] })
    for (const v of [4.4, 4.5, 4.3]) await recordTrialSpeed(LFM3, { tokenSpeed: v, tokenCount: 60 })
    expect(useCramponTrial.getState().speeds[LFM3]).toEqual([4.4, 4.5, 4.3])
    expect(hoisted.pull).not.toHaveBeenCalled()
  })

  it('ne dit rien au-dessus du seuil', async () => {
    for (const v of [3.6, 3.7, 3.5]) await recordTrialSpeed(LFM3, { tokenSpeed: v, tokenCount: 60 })
    expect(hoisted.pull).not.toHaveBeenCalled()
  })

  it('ignore les réponses trop courtes pour être mesurées', async () => {
    for (let i = 0; i < 5; i++) await recordTrialSpeed(LFM3, { tokenSpeed: 1, tokenCount: 8 })
    expect(hoisted.pull).not.toHaveBeenCalled()
  })

  it('ne juge pas un modèle importé hors des règles', async () => {
    for (let i = 0; i < 3; i++) await recordTrialSpeed('moi/mon-modele', { tokenSpeed: 1, tokenCount: 60 })
    expect(hoisted.pull).not.toHaveBeenCalled()
  })
})
