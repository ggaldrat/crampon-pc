import { useEffect, useState } from 'react'
import { getVersion } from '@tauri-apps/api/app'
import { UI_TEXT, formatSize, median, tagline } from '@crampon/commun'
import { useModelProvider } from '@/hooks/useModelProvider'
import { useCramponModel } from './useCramponModel'
import { ruleKeyFor, useCramponTrial } from './trial'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/** Crampon : le menu About (version, données envoyées, crédits). */
export function CramponAboutDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [version, setVersion] = useState('')
  useEffect(() => {
    getVersion()
      .then(setVersion)
      .catch(() => setVersion(VERSION))
  }, [])
  // Ce que Crampon a choisi : seul endroit où le modèle est nommé.
  const selected = useModelProvider((st) => st.selectedModel)
  const { rules, machine, fetchLatestJanModel } = useCramponModel()
  const speeds = useCramponTrial((st) => st.speeds)
  useEffect(() => {
    if (open && (!rules || !machine)) void fetchLatestJanModel()
  }, [open, rules, machine, fetchLatestJanModel])
  const key = rules && selected ? ruleKeyFor(rules, selected.id) : null
  const ruleModel = key && rules ? rules.models[key] : null
  const samples = selected ? speeds[selected.id] ?? [] : []
  const rows: [string, string][] = [
    [
      UI_TEXT.aboutModel,
      ruleModel
        ? `${ruleModel.display_name} · ${formatSize(ruleModel.size_bytes)}`
        : selected?.id ?? '—',
    ],
    [
      UI_TEXT.aboutSpeed,
      samples.length ? `${median(samples).toFixed(1)} tok/s` : '—',
    ],
    [
      UI_TEXT.aboutMemory,
      machine
        ? `${Math.round(machine.ramGb)} GB RAM · ${
            machine.vramGb > 0
              ? `${Math.round(machine.vramGb)} GB GPU`
              : UI_TEXT.integratedGpu
          }`
        : '—',
    ],
  ]
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" data-testid="crampon-about-dialog">
        <DialogHeader className="items-center text-center">
          <img
            src="/images/crampon-logo.svg"
            alt=""
            className="mb-2 size-14 rounded-2xl"
          />
          <DialogTitle>
            {UI_TEXT.appName} {version}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">{tagline('computer')}</p>
        </DialogHeader>
        <dl
          className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[14px] border p-3 text-sm"
          data-testid="crampon-about-model"
        >
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-3 text-sm">
          <p>{UI_TEXT.reportsNotice}</p>
          <p>
            <a
              className="underline"
              href="https://crampon.blandy-studio.com/"
              target="_blank"
              rel="noreferrer"
            >
              {UI_TEXT.updatesNotice}
            </a>
          </p>
          <p className="text-xs text-muted-foreground">
            Jan · llama.cpp ·{' '}
            <a
              className="underline"
              href="https://github.com/ggaldrat/crampon-pc"
              target="_blank"
              rel="noreferrer"
            >
              github.com/ggaldrat/crampon-pc
            </a>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
