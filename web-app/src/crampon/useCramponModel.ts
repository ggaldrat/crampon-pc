import { create } from 'zustand'
import { invoke } from '@tauri-apps/api/core'
import type { CatalogModel } from '@/services/models/types'
import { getServiceHub } from '@/hooks/useServiceHub'
import {
  describeMachine,
  parseRules,
  pickModel,
  toCatalogModel,
  type Machine,
  type PcRules,
  type Pick,
} from './rules'

/**
 * Remplace useLatestJanModel à l'écran d'accueil : le modèle proposé est celui
 * des règles Crampon pour cette machine, pas le dernier modèle de Jan.
 */
type State = {
  model: CatalogModel | null
  pick: Pick | null
  rules: PcRules | null
  machine: Machine | null
  error: boolean
  loading: boolean
  fetchLatestJanModel: (force?: boolean) => Promise<void>
}

export const useCramponModel = create<State>()((set, get) => ({
  model: null,
  pick: null,
  rules: null,
  machine: null,
  error: false,
  loading: false,
  fetchLatestJanModel: async () => {
    if (get().loading) return
    set({ loading: true, error: false })
    try {
      const rules = parseRules(await invoke<string>('crampon_rules'))
      const hw = await getServiceHub().hardware().getHardwareInfo()
      const machine = hw ? describeMachine(hw) : null
      const pick = rules && machine ? pickModel(rules, machine) : null
      set({
        pick,
        rules,
        machine,
        model: pick ? toCatalogModel(pick.model) : null,
        error: !pick,
        loading: false,
      })
    } catch (error) {
      console.error('[Crampon] model choice failed:', error)
      set({ error: true, loading: false })
    }
  },
}))
