/**
 * Crampon 0.13 (décision du 29/12/2026) : le modèle installé suit la tête de
 * gamme des règles, qui suivent le banc Crampon (veille/banc_regles.py).
 * Vérifié à chaque lancement, avant toute conversation :
 * - le premier modèle de la gamme qui tient en mémoire, hors modèles jugés
 *   trop lents ici (trial.ts), est déjà téléchargé : il est choisi tout de suite ;
 * - sinon il est téléchargé en arrière-plan et choisi au lancement suivant,
 *   jamais au milieu d'une conversation ;
 * - un modèle importé à la main n'est jamais remplacé : seuls les modèles
 *   venus des règles (vus au moins une fois dans les règles) suivent.
 * L'ancien fichier reste sur le disque.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useModelProvider } from '@/hooks/useModelProvider'
import { localStorageKey } from '@/constants/localStorage'
import { getServiceHub } from '@/hooks/useServiceHub'
import { useCramponModel } from './useCramponModel'
import { pickModel, toCatalogModel, type Machine, type PcRules } from './rules'
import { ruleKeyFor, useCramponTrial } from './trial'
import { cramponReport } from './reports'

type FollowState = {
  /** Identifiants de modèles déjà vus dans les règles (donc installés par Crampon). */
  seen: string[]
}

export const useCramponFollow = create<FollowState>()(
  persist((): FollowState => ({ seen: [] }), {
    name: 'crampon-follow',
    storage: createJSONStorage(() => localStorage),
  })
)

export const ruleModelIds = (rules: PcRules): string[] =>
  Object.values(rules.models).map((m) => toCatalogModel(m).quants![0].model_id)

export type Decision =
  | { action: 'none' }
  | { action: 'switch'; modelId: string; path: string; key: string }

/** Que faire du modèle choisi `currentId` sur cette machine. */
export function decide(
  rules: PcRules,
  machine: Machine,
  currentId: string | undefined,
  excluded: string[],
  seen: string[]
): Decision {
  if (!currentId) return { action: 'none' } // accueil pas encore fait
  const pick = pickModel(rules, machine, excluded)
  if (!pick) return { action: 'none' }
  const option = toCatalogModel(pick.model).quants![0]
  if (option.model_id === currentId) return { action: 'none' }
  if (!ruleKeyFor(rules, currentId) && !seen.includes(currentId)) {
    return { action: 'none' } // importé à la main
  }
  return { action: 'switch', modelId: option.model_id, path: option.path, key: pick.key }
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Au lancement (main.tsx). */
export async function followRulesHead(): Promise<void> {
  try {
    // Les services de Jan ne sont prêts qu'un peu après le lancement.
    for (let i = 0; i < 30; i++) {
      await useCramponModel.getState().fetchLatestJanModel()
      const s = useCramponModel.getState()
      if (s.rules && s.machine) break
      await pause(1000)
    }
    const { rules, machine } = useCramponModel.getState()
    if (!rules || !machine) return
    for (let i = 0; i < 30 && !useModelProvider.getState().selectedModel; i++) await pause(1000)
    const mp = useModelProvider.getState()
    if (mp.selectedProvider !== 'llamacpp') return
    const current = mp.selectedModel?.id
    const seen = [...new Set([...useCramponFollow.getState().seen, ...ruleModelIds(rules)])]
    useCramponFollow.setState({ seen })
    const d = decide(rules, machine, current, useCramponTrial.getState().excluded, seen)
    if (d.action === 'none') return
    const local = mp.getProviderByName('llamacpp')?.models.some((m) => m.id === d.modelId)
    if (local) {
      mp.selectModelProvider('llamacpp', d.modelId)
      localStorage.setItem(
        localStorageKey.lastUsedModel,
        JSON.stringify({ provider: 'llamacpp', model: d.modelId })
      )
      cramponReport('model_update_swap', { from: current, to: d.modelId, rulesVersion: rules.rules_version })
      return
    }
    cramponReport('model_update_found', { from: current, to: d.modelId, rulesVersion: rules.rules_version })
    await getServiceHub()
      .models()
      .pullModelWithMetadata(d.modelId, d.path, undefined, undefined, true)
  } catch (error) {
    cramponReport('model_update_error', { error: String(error) })
  }
}
