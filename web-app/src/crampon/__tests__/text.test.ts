import { describe, it, expect } from 'vitest'
import { dropStrayThinking } from '../text'

describe('Crampon : brouillon fermé par </think>', () => {
  it('ne garde que la réponse après la balise', () => {
    expect(dropStrayThinking('Brouillon.</think>Réponse.')).toBe('Réponse.')
  })
  it('laisse un texte sans balise', () => {
    expect(dropStrayThinking('Réponse.')).toBe('Réponse.')
  })
  it('laisse un bloc <think> complet à son traitement habituel', () => {
    expect(dropStrayThinking('<think>a</think>b')).toBe('<think>a</think>b')
  })
  it('cache aussi un brouillon que rien ne suit (avant un appel d’outil)', () => {
    expect(dropStrayThinking('Utilisons calculate. Résultat : 12.</think>')).toBe('')
  })
})
