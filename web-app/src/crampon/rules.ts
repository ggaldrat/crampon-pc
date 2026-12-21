/**
 * Crampon : choix du modèle selon la machine, d'après les règles signées
 * (src-tauri/src/core/crampon, qui en vérifie la signature ; source dans
 * ~/crampon/web/rules/rules.pc.v1.json sur BlandyStudio).
 */
import type { CatalogModel } from '@/services/models/types'
import type { HardwareData } from '@/hooks/useHardware'
import { sanitizeModelId } from '@/lib/utils'

export interface RulesModel {
  display_name: string
  hf_repo: string
  hf_filename: string
  size_bytes: number
  sha256?: string
  min_ram_gb: number
}

export interface RulesCondition {
  min_ram_gb?: number
  min_vram_gb?: number
}

export interface RulesTier {
  id: string
  when: RulesCondition[]
  candidates: string[]
}

export interface PcRules {
  schema: string
  rules_version: string
  min_tg_tok_s: number
  tiers: RulesTier[]
  models: Record<string, RulesModel>
}

export interface Machine {
  ramGb: number
  /** Mémoire de la plus grosse carte graphique dédiée ; 0 sans carte dédiée. */
  vramGb: number
}

const GIB = 1024

/** Une puce intégrée partage la mémoire vive : seule une carte dédiée compte. */
export function describeMachine(hw: HardwareData): Machine {
  const ramMb = hw.ram?.total || hw.total_memory || 0
  const vramMb = Math.max(
    0,
    ...hw.gpus
      .filter((g) => g.vulkan_info?.device_type === 'DiscreteGpu' || g.nvidia_info)
      .map((g) => g.total_memory || 0)
  )
  return { ramGb: ramMb / GIB, vramGb: vramMb / GIB }
}

const meets = (m: Machine, c: RulesCondition) =>
  m.ramGb >= (c.min_ram_gb ?? 0) && m.vramGb >= (c.min_vram_gb ?? 0)

export function pickTier(rules: PcRules, m: Machine): RulesTier | null {
  return rules.tiers.find((t) => t.when.some((c) => meets(m, c))) ?? null
}

export interface Pick {
  tier: string
  key: string
  model: RulesModel
  /** Les autres modèles de la gamme qui tiennent en mémoire, dans l'ordre. */
  fallbacks: string[]
}

/**
 * Le premier modèle de la gamme qui tient en mémoire. `excluded` : modèles
 * écartés par l'essai sur la machine (trop lents).
 */
export function pickModel(
  rules: PcRules,
  m: Machine,
  excluded: string[] = []
): Pick | null {
  const tier = pickTier(rules, m)
  if (!tier) return null
  const fit = tier.candidates.filter(
    (k) => rules.models[k] && rules.models[k].min_ram_gb <= m.ramGb && !excluded.includes(k)
  )
  if (fit.length === 0) return null
  return { tier: tier.id, key: fit[0], model: rules.models[fit[0]], fallbacks: fit.slice(1) }
}

const formatSize = (size: number) =>
  size < 1024 ** 3
    ? `${(size / 1024 ** 2).toFixed(1)} MB`
    : `${(size / 1024 ** 3).toFixed(1)} GB`

/** Le modèle choisi sous la forme qu'attend l'écran d'accueil de Jan. */
export function toCatalogModel(model: RulesModel): CatalogModel {
  const author = model.hf_repo.split('/')[0]
  return {
    model_name: model.hf_repo,
    display_name: model.display_name,
    description: '',
    developer: author,
    downloads: 0,
    quants: [
      {
        model_id: `${author}/${sanitizeModelId(model.hf_filename.replace(/\.gguf$/i, ''))}`,
        path: `https://huggingface.co/${model.hf_repo}/resolve/main/${model.hf_filename}`,
        file_size: formatSize(model.size_bytes),
      },
    ],
  }
}

export function parseRules(text: string): PcRules | null {
  try {
    const r = JSON.parse(text) as PcRules
    return r.schema === 'crampon-pc-rules/1' && Array.isArray(r.tiers) ? r : null
  } catch {
    return null
  }
}
