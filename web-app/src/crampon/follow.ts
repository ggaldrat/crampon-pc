/**
 * Crampon 0.13 : remplacement automatique du modèle, la règle commune au
 * téléphone et au PC (crampon-commun/src/update.ts) :
 * 1. cible = premier modèle de la gamme qui tient en mémoire, hors modèles
 *    trop lents ici (trial.ts), « Thinking » ou échoués ;
 * 2. téléchargement sur une connexion non facturée (NetworkManager, commande
 *    crampon_metered ; inconnue = non facturée) ;
 * 3. changement dès que le téléchargement est fini et qu'aucune conversation
 *    n'est ouverte (pas sur une page de conversation, rien en cours d'écriture) ;
 * 4. courte réponse de vérification ; échec → retour à l'ancien modèle, la
 *    cible n'est plus retentée avant une mise à jour de l'appli ;
 * 5. ancien fichier supprimé après une vérification réussie ;
 * 6. mêmes rapports que le téléphone (UPDATE_EVENTS).
 * Vérifié à chaque lancement.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { invoke } from '@tauri-apps/api/core'
import { EngineManager, type AIEngine } from '@janhq/core'
import {
  CRAMPON_VERSION,
  failedSince,
  MIN_SPEED,
  slowModels,
  mayDownload,
  UPDATE_CHECK,
  UPDATE_EVENTS,
  updateCheckPassed,
  updateTarget,
  type UpdateSwapResult,
} from '@crampon/commun'
import { useModelProvider } from '@/hooks/useModelProvider'
import { useAppState } from '@/hooks/useAppState'
import { localStorageKey } from '@/constants/localStorage'
import { getServiceHub } from '@/hooks/useServiceHub'
import { useCramponModel } from './useCramponModel'
import { pickModel, toCatalogModel, type Machine, type PcRules } from './rules'
import { useCramponTrial } from './trial'
import { cramponReport } from './reports'

type FollowState = {
  /** Modèles qui ont échoué ici (chargement ou réponse de vérification). */
  failed: string[]
  /** Version de l'appli qui les a notés (CRAMPON_VERSION). */
  failedVersion: string | null
}

export const useCramponFollow = create<FollowState>()(
  persist((): FollowState => ({ failed: [], failedVersion: null }), {
    name: 'crampon-follow',
    storage: createJSONStorage(() => localStorage),
  })
)

const idOf = (rules: PcRules, key: string) =>
  toCatalogModel(rules.models[key]).quants![0].model_id

/** Les entrées de la règle commune, à partir des règles PC. */
export function updateInputs(
  rules: PcRules,
  machine: Machine,
  current: string | undefined,
  speeds: Record<string, number[]>,
  failed: string[]
) {
  // la gamme de la machine, modèles qui tiennent en mémoire, dans l'ordre
  const first = pickModel(rules, machine)
  const keys = first ? [first.key, ...first.fallbacks] : []
  return {
    tier: keys.map((k) => idOf(rules, k)),
    current,
    // 0.14 : trop lents d'après leurs dernières vitesses, jamais pour toujours
    tooSlow: slowModels(speeds, rules.min_tg_tok_s ?? MIN_SPEED.computer),
    failed,
  }
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Aucune conversation ouverte : ni page de conversation, ni réponse en cours. */
export const noConversationOpen = (pathname: string, streaming: number) =>
  !pathname.startsWith('/threads/') && streaming === 0

function select(modelId: string) {
  useModelProvider.getState().selectModelProvider('llamacpp', modelId)
  localStorage.setItem(
    localStorageKey.lastUsedModel,
    JSON.stringify({ provider: 'llamacpp', model: modelId })
  )
}

/** Point 4 : charger le modèle et lui faire écrire quelques tokens. */
async function loadAndCheck(modelId: string): Promise<UpdateSwapResult> {
  try {
    const provider = useModelProvider.getState().getProviderByName('llamacpp')
    if (!provider) return 'failed'
    select(modelId)
    await getServiceHub().models().startModel(provider, modelId)
    if (useModelProvider.getState().selectedModel?.id !== modelId)
      return 'replaced'
    const engine = EngineManager.instance().get('llamacpp') as
      | AIEngine
      | undefined
    const r = (await engine?.chat({
      model: modelId,
      messages: [{ role: 'user', content: UPDATE_CHECK.prompt }],
      max_tokens: UPDATE_CHECK.maxTokens,
      stream: false,
      chat_template_kwargs: { enable_thinking: false },
    } as never)) as
      | { choices?: { message?: { content?: string } }[] }
      | undefined
    return updateCheckPassed(r?.choices?.[0]?.message?.content)
      ? 'ok'
      : 'failed'
  } catch {
    return 'failed'
  }
}

/** Le moteur llama.cpp de Jan est enregistré (attente d'au plus 2 min). */
export async function engineReady(
  get: () => unknown = () => EngineManager.instance().get('llamacpp'),
  tries = 120,
  wait: (ms: number) => Promise<unknown> = pause
): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (get()) return true
    await wait(1000)
  }
  return !!get()
}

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
    for (let i = 0; i < 30 && !useModelProvider.getState().selectedModel; i++)
      await pause(1000)
    const mp = useModelProvider.getState()
    if (mp.selectedProvider !== 'llamacpp') return
    const current = mp.selectedModel?.id
    const f = useCramponFollow.getState()
    const failed = failedSince(f.failed, f.failedVersion, CRAMPON_VERSION)
    const target = updateTarget(
      updateInputs(
        rules,
        machine,
        current,
        useCramponTrial.getState().speeds,
        failed
      )
    )
    if (!target) return
    const has = () =>
      !!useModelProvider
        .getState()
        .getProviderByName('llamacpp')
        ?.models.some((m) => m.id === target)

    // Point 2 : téléchargement sur une connexion non facturée seulement.
    if (!has()) {
      const metered = await invoke<boolean | null>('crampon_metered').catch(
        () => null
      )
      if (!mayDownload(metered)) {
        cramponReport(UPDATE_EVENTS.waitingNetwork, { to: target })
        return
      }
      cramponReport(UPDATE_EVENTS.found, {
        from: current,
        to: target,
        rulesVersion: rules.rules_version,
      })
      const key = Object.keys(rules.models).find(
        (k) => idOf(rules, k) === target
      )!
      const option = toCatalogModel(rules.models[key]).quants![0]
      // 0.14 : le moteur de Jan n'est prêt qu'un peu après le lancement ;
      // sans lui, la demande de téléchargement était ignorée sans erreur
      // (ThinkPad, 29/12/2026).
      if (!(await engineReady())) {
        cramponReport(UPDATE_EVENTS.downloadFailed, {
          to: target,
          reason: 'engine_not_ready',
        })
        return
      }
      // Attend la fin du téléchargement (et non plus 20 s) ; réessayé au
      // prochain lancement en cas d'échec.
      try {
        await getServiceHub()
          .models()
          .pullModelWithMetadata(
            option.model_id,
            option.path,
            undefined,
            undefined,
            true
          )
      } catch (error) {
        cramponReport(UPDATE_EVENTS.downloadFailed, {
          to: target,
          reason: 'download',
          error: String(error),
        })
        return
      }
      // la liste des modèles de Jan se met à jour juste après l'import
      for (let i = 0; i < 60 && !has(); i++) await pause(1000)
      if (!has()) {
        cramponReport(UPDATE_EVENTS.downloadFailed, {
          to: target,
          reason: 'not_registered',
        })
        return
      }
    }

    // Point 3 : aucune conversation ouverte.
    while (
      !noConversationOpen(
        window.location.pathname,
        Object.keys(useAppState.getState().streamingContents ?? {}).length
      )
    ) {
      await pause(3000)
    }

    // Points 4 et 5.
    const result = await loadAndCheck(target)
    cramponReport(UPDATE_EVENTS.swap, { from: current, to: target, result })
    if (result === 'ok') {
      if (current)
        await getServiceHub()
          .models()
          .deleteModel(current)
          .catch(() => {})
      return
    }
    if (result === 'replaced') return
    useCramponFollow.setState({
      failed: [...new Set([...failed, target])],
      failedVersion: CRAMPON_VERSION,
    })
    if (current) select(current)
    await getServiceHub()
      .models()
      .deleteModel(target)
      .catch(() => {})
  } catch (error) {
    cramponReport(UPDATE_EVENTS.error, { error: String(error) })
  }
}
