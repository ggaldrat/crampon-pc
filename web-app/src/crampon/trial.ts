/**
 * Crampon : essai du modèle sur la machine. On mesure la vitesse d'écriture
 * des vraies réponses ; si la médiane des 3 dernières (d'au moins 20 tokens)
 * passe sous le seuil des règles (min_tg_tok_s), Crampon passe une fois, seul,
 * au modèle suivant de la gamme (décision du 22/12/2026 : aucun choix à faire).
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { AppEvent, events } from '@janhq/core'
import { useModelProvider } from '@/hooks/useModelProvider'
import { localStorageKey } from '@/constants/localStorage'
import { getServiceHub } from '@/hooks/useServiceHub'
import { useCramponModel } from './useCramponModel'
import { pickModel, toCatalogModel, type PcRules } from './rules'
import {
  addSpeedSample,
  MIN_SPEED,
  SPEED_MIN_TOKENS,
  SPEED_SAMPLES,
  slowModels,
  tooSlow,
} from '@crampon/commun'
import { cramponReport } from './reports'

// Règle commune au téléphone et au PC (code commun, speed.ts).
export const MIN_TOKENS = SPEED_MIN_TOKENS
export const SAMPLES = SPEED_SAMPLES

type TrialState = {
  speeds: Record<string, number[]>
  /** Modèles pour lesquels la proposition a déjà été faite. */
  offered: string[]
  /** Clés des règles écartées parce que trop lentes ici. */
  excluded: string[]
}

export const useCramponTrial = create<TrialState>()(
  persist((): TrialState => ({ speeds: {}, offered: [], excluded: [] }), {
    name: 'crampon-trial',
    storage: createJSONStorage(() => localStorage),
  })
)

/** La clé des règles dont le fichier donne cet identifiant de modèle. */
export function ruleKeyFor(rules: PcRules, modelId: string): string | null {
  for (const [key, m] of Object.entries(rules.models)) {
    if (toCatalogModel(m).quants?.[0].model_id === modelId) return key
  }
  return null
}

/** Appelé à la fin de chaque réponse (lib/custom-chat-transport.ts). */
export async function recordTrialSpeed(
  modelId: string | undefined,
  speed: { tokenSpeed: number; tokenCount: number }
): Promise<void> {
  if (!modelId) return
  const trial = useCramponTrial.getState()
  const before = trial.speeds[modelId] ?? []
  const list = addSpeedSample(before, speed.tokenSpeed, speed.tokenCount)
  if (list === before) return
  // La vitesse est toujours notée (About l'affiche) ; un modèle déjà jugé
  // lent ne déclenche pas un second changement.
  useCramponTrial.setState({ speeds: { ...trial.speeds, [modelId]: list } })
  if (trial.offered.includes(modelId) || list.length < SAMPLES) return

  const store = useCramponModel.getState()
  if (!store.rules || !store.machine) await store.fetchLatestJanModel()
  const { rules, machine } = useCramponModel.getState()
  if (!rules || !machine) return
  const key = ruleKeyFor(rules, modelId)
  const speedNow = tooSlow(list, rules.min_tg_tok_s ?? MIN_SPEED.computer)
  // Un modèle importé à la main n'est pas jugé : il n'est pas dans les règles.
  if (!key || speedNow === null) return

  // 0.14 : écartés d'après leurs dernières vitesses seulement, jamais pour toujours
  const slow = slowModels(
    { ...useCramponTrial.getState().speeds, [modelId]: list },
    rules.min_tg_tok_s ?? MIN_SPEED.computer
  )
  const excluded = [
    ...new Set([
      key,
      ...slow
        .map((id) => ruleKeyFor(rules, id))
        .filter((k): k is string => !!k),
    ]),
  ]
  useCramponTrial.setState((s) => ({
    offered: [...s.offered, modelId],
    excluded,
  }))
  const next = pickModel(rules, machine, excluded)
  cramponReport('speed_slow', {
    model: modelId,
    speeds: list,
    median: speedNow,
    threshold: rules.min_tg_tok_s,
    proposed: next?.key ?? null,
  })
  if (!next) return
  const option = toCatalogModel(next.model).quants![0]
  // Option a (22/12/2026) : aucun choix, Crampon télécharge le modèle plus
  // léger en arrière-plan et l'utilise dès qu'il est prêt (chats suivants).
  cramponReport('speed_switch', { model: modelId, next: option.model_id })
  switchWhenReady(option.model_id)
  void getServiceHub()
    .models()
    .pullModelWithMetadata(
      option.model_id,
      option.path,
      undefined,
      undefined,
      true
    )
}

/** Sélectionne ce modèle dès que Jan l'a importé. */
function switchWhenReady(modelId: string) {
  const onImported = (payload: { modelId: string }) => {
    if (payload.modelId !== modelId) return
    events.off(AppEvent.onModelImported, onImported)
    useModelProvider.getState().selectModelProvider('llamacpp', modelId)
    localStorage.setItem(
      localStorageKey.lastUsedModel,
      JSON.stringify({ provider: 'llamacpp', model: modelId })
    )
    cramponReport('speed_switched', { model: modelId })
  }
  events.on(AppEvent.onModelImported, onImported)
}
