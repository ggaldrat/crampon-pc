import { describe, expect, it, vi } from 'vitest'
import { withAllButtons } from '@/crampon/windowButtons'

describe('Crampon : boutons de fenêtre', () => {
  it('ajoute réduire et agrandir quand GNOME ne donne que fermer', () => {
    expect(withAllButtons({ left: [], right: ['close'] })).toEqual({
      left: [],
      right: ['minimize', 'maximize', 'close'],
    })
  })
  it('les met à gauche si fermer est à gauche', () => {
    expect(withAllButtons({ left: ['close'], right: [] })).toEqual({
      left: ['close', 'minimize', 'maximize'],
      right: [],
    })
  })
  it('ne touche pas une disposition complète', () => {
    const l = { left: ['maximize' as const], right: ['minimize' as const, 'close' as const] }
    expect(withAllButtons(l)).toBe(l)
  })
  it('sans aucun bouton : les trois à droite', () => {
    expect(withAllButtons({ left: [], right: [] }).right).toEqual(['minimize', 'maximize', 'close'])
  })
})
