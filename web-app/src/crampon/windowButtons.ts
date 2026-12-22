import type { ButtonId, TitlebarLayout } from '@/stores/titlebar-layout-store'

/**
 * Crampon : toujours réduire, agrandir et fermer. Le réglage GNOME lu par
 * get_titlebar_layout ne donne parfois que « close » (Ubuntu du ThinkPad,
 * essai 10) : la fenêtre ne pouvait alors ni se réduire ni s'agrandir. Les
 * boutons manquants vont du côté du bouton fermer, dans l'ordre habituel.
 */
export function withAllButtons(layout: TitlebarLayout): TitlebarLayout {
  const all: ButtonId[] = ['minimize', 'maximize', 'close']
  const present = new Set([...layout.left, ...layout.right])
  if (all.every((id) => present.has(id))) return layout
  const side = layout.left.includes('close') ? 'left' : 'right'
  const kept = layout[side].filter((id) => all.includes(id))
  const merged = all.filter((id) => kept.includes(id) || !present.has(id))
  return {
    ...layout,
    [side]:
      side === 'left'
        ? ['close', ...merged.filter((id) => id !== 'close')]
        : merged,
  }
}
