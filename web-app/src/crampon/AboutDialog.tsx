import { useEffect, useState } from 'react'
import { getVersion } from '@tauri-apps/api/app'
import { UI_TEXT, tagline } from '@crampon/commun'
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
