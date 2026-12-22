import { toolChip, type ServedTool } from '@crampon/commun'

/**
 * Pastilles des outils servis d'office (maquette v2) : « Wikipedia · Pompe »,
 * avec le lien de l'article, « Time · Tokyo ».
 */
export function CramponServedChips({ served }: { served?: ServedTool[] }) {
  if (!served?.length) return null
  return (
    <div className="flex flex-wrap gap-1.5" data-testid="crampon-served">
      {served.map((s, i) => {
        const label = toolChip(s.tool, s.detail)
        const chip = (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-0.5 text-xs text-muted-foreground">
            <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#dbe9f6] text-[10px] font-bold text-[#16263d]">
              {s.tool === 'wikipedia' ? 'W' : s.tool === 'datetime' ? '◷' : '='}
            </span>
            {label}
          </span>
        )
        return s.url ? (
          <a key={i} href={s.url} target="_blank" rel="noreferrer" className="hover:opacity-80">
            {chip}
          </a>
        ) : (
          <span key={i}>{chip}</span>
        )
      })}
    </div>
  )
}
