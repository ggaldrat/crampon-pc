/**
 * Crampon : essai du modèle sur la machine. On mesure la vitesse d'écriture
 * des vraies réponses ; si la médiane des 3 dernières (d'au moins 20 tokens)
 * passe sous le seuil des règles (min_tg_tok_s), on propose une fois le
 * modèle suivant de la gamme. Rien n'est téléchargé sans l'accord de la
 * personne.
 */
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { toast } from 'sonner'
import { i18n } from '@/i18n/react-i18next-compat'
import { getServiceHub } from '@/hooks/useServiceHub'
import { useCramponModel } from './useCramponModel'
import { pickModel, toCatalogModel, type PcRules } from './rules'

export const MIN_TOKENS = 20
export const SAMPLES = 3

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

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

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
  if (!modelId || speed.tokenCount < MIN_TOKENS || !(speed.tokenSpeed > 0)) return
  const trial = useCramponTrial.getState()
  if (trial.offered.includes(modelId)) return
  const list = [...(trial.speeds[modelId] ?? []), speed.tokenSpeed].slice(-SAMPLES)
  useCramponTrial.setState({ speeds: { ...trial.speeds, [modelId]: list } })
  if (list.length < SAMPLES) return

  const store = useCramponModel.getState()
  if (!store.rules || !store.machine) await store.fetchLatestJanModel()
  const { rules, machine } = useCramponModel.getState()
  if (!rules || !machine) return
  const key = ruleKeyFor(rules, modelId)
  const speedNow = median(list)
  // Un modèle importé à la main n'est pas jugé : il n'est pas dans les règles.
  if (!key || speedNow >= rules.min_tg_tok_s) return

  const excluded = [...new Set([...useCramponTrial.getState().excluded, key])]
  useCramponTrial.setState((s) => ({ offered: [...s.offered, modelId], excluded }))
  const next = pickModel(rules, machine, excluded)
  if (!next) return
  const option = toCatalogModel(next.model).quants![0]
  toast(
    i18n.t('common:crampon.trial.slowTitle', {
      model: rules.models[key].display_name,
      speed: speedNow.toFixed(1),
    }),
    {
      description: i18n.t('common:crampon.trial.slowBody', {
        next: next.model.display_name,
        size: option.file_size,
      }),
      duration: Infinity,
      action: {
        label: i18n.t('common:crampon.trial.slowDownload'),
        onClick: () =>
          getServiceHub().models().pullModelWithMetadata(option.model_id, option.path, undefined, undefined, true),
      },
      cancel: { label: i18n.t('common:crampon.trial.slowKeep'), onClick: () => {} },
    }
  )
}
