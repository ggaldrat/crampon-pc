import { useEffect, useMemo } from 'react'
import { UI_TEXT, bestFor } from '@crampon/commun'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useModelProvider } from '@/hooks/useModelProvider'
import { useDownloadStore } from '@/hooks/useDownloadStore'
import { getServiceHub } from '@/hooks/useServiceHub'
import { localStorageKey } from '@/constants/localStorage'
import { useCramponModel } from './useCramponModel'
import { useCramponTrial } from './trial'
import { pickModel, toCatalogModel } from './rules'
import { cramponReport } from './reports'

/**
 * Crampon : le menu Model, à la place des réglages du moteur (réglages
 * cachés, 22/12/2026). Seulement les modèles des règles qui tiennent dans
 * cette machine, le premier marqué « Best for this computer ».
 */
export function CramponModelDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { rules, machine, fetchLatestJanModel } = useCramponModel()
  const { getProviderByName, selectModelProvider, selectedModel } =
    useModelProvider()
  const { downloads } = useDownloadStore()
  const excluded = useCramponTrial((s) => s.excluded)

  useEffect(() => {
    if (open && (!rules || !machine)) void fetchLatestJanModel()
  }, [open, rules, machine, fetchLatestJanModel])

  const options = useMemo(() => {
    if (!rules || !machine) return []
    const pick = pickModel(rules, machine)
    if (!pick) return []
    return [pick.key, ...pick.fallbacks].map((key) => ({
      key,
      slow: excluded.includes(key),
      option: toCatalogModel(rules.models[key]).quants![0],
      name: rules.models[key].display_name,
    }))
  }, [rules, machine, excluded])

  const installed = new Set(
    (getProviderByName('llamacpp')?.models ?? []).map((m) => m.id)
  )

  const use = (modelId: string) => {
    selectModelProvider('llamacpp', modelId)
    localStorage.setItem(
      localStorageKey.lastUsedModel,
      JSON.stringify({ provider: 'llamacpp', model: modelId })
    )
    cramponReport('model_choice', { model: modelId, from: 'menu' })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="crampon-model-dialog">
        <DialogHeader>
          <DialogTitle>{UI_TEXT.model}</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col gap-2">
          {options.map(({ key, option, name, slow }, index) => {
            const id = option.model_id
            const progress = downloads[id]?.progress
            const inUse = selectedModel?.id === id
            return (
              <li
                key={key}
                className="flex items-center gap-3 rounded-[14px] border p-3"
              >
                <div className="min-w-0 flex-1">
                  {index === 0 && (
                    <span className="mb-1 inline-block rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                      {bestFor('computer')}
                    </span>
                  )}
                  <p className="truncate text-sm font-semibold">{name}</p>
                  <p className="text-xs text-muted-foreground">
                    {option.file_size}
                    {slow && ` · ${UI_TEXT.trialSlow.split('.')[0]}`}
                  </p>
                </div>
                {inUse ? (
                  <span className="text-xs text-muted-foreground">✓</span>
                ) : installed.has(id) ? (
                  <Button size="sm" variant="outline" onClick={() => use(id)}>
                    {UI_TEXT.trialSwitch}
                  </Button>
                ) : progress !== undefined ? (
                  <div className="w-20">
                    <Progress value={progress * 100} />
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => {
                      cramponReport('model_download', { model: id, from: 'menu' })
                      void getServiceHub()
                        .models()
                        .pullModelWithMetadata(id, option.path, undefined, undefined, true)
                    }}
                  >
                    {UI_TEXT.download}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
