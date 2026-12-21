import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const hoisted = vi.hoisted(() => ({ toast: vi.fn(), pull: vi.fn() }))
vi.mock('sonner', () => ({ toast: hoisted.toast }))
vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({ models: () => ({ pullModelWithMetadata: hoisted.pull }) }),
}))
vi.mock('@/i18n/react-i18next-compat', () => ({
  i18n: { t: (k: string, o?: Record<string, string>) => `${k} ${JSON.stringify(o ?? {})}` },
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
    hoisted.toast.mockReset()
    useCramponTrial.setState({ speeds: {}, offered: [], excluded: [] })
    useCramponModel.setState({ rules, machine: { ramGb: 7.6, vramGb: 0 } })
  })

  it('retrouve le modèle des règles à partir de son identifiant', () => {
    expect(ruleKeyFor(rules, LFM3)).toBe('lfm3-1.7b')
    expect(ruleKeyFor(rules, 'quelqu-un/autre')).toBeNull()
  })

  it('propose une fois MiniCPM5 si LFM3 écrit sous 3,5 tokens/s', async () => {
    for (const v of [3.1, 3.3, 3.2, 3.0]) await recordTrialSpeed(LFM3, { tokenSpeed: v, tokenCount: 60 })
    expect(hoisted.toast).toHaveBeenCalledTimes(1)
    expect(hoisted.toast.mock.calls[0][1].description).toContain('MiniCPM5 1B')
    expect(useCramponTrial.getState().excluded).toEqual(['lfm3-1.7b'])
  })

  it('ne dit rien au-dessus du seuil', async () => {
    for (const v of [3.6, 3.7, 3.5]) await recordTrialSpeed(LFM3, { tokenSpeed: v, tokenCount: 60 })
    expect(hoisted.toast).not.toHaveBeenCalled()
  })

  it('ignore les réponses trop courtes pour être mesurées', async () => {
    for (let i = 0; i < 5; i++) await recordTrialSpeed(LFM3, { tokenSpeed: 1, tokenCount: 8 })
    expect(hoisted.toast).not.toHaveBeenCalled()
  })

  it('ne juge pas un modèle importé hors des règles', async () => {
    for (let i = 0; i < 3; i++) await recordTrialSpeed('moi/mon-modele', { tokenSpeed: 1, tokenCount: 60 })
    expect(hoisted.toast).not.toHaveBeenCalled()
  })
})
