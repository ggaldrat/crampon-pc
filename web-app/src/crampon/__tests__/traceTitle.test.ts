import { describe, it, expect } from 'vitest'
import { cramponTraceTitle } from '../traceTitle'

describe('Crampon : titre d’une trace d’outils', () => {
  it('résume la calculatrice par son calcul', () => {
    expect(
      cramponTraceTitle([
        {
          type: 'tool-calculate',
          input: { expression: '80 * 15%' },
          output: { content: '80 * 15% = 12' },
        },
      ])
    ).toBe('Calculator · 80 * 15% = 12')
  })
  it('laisse le titre de Jan pour un autre outil', () => {
    expect(cramponTraceTitle([{ type: 'tool-bash', input: {} }])).toBeUndefined()
    expect(cramponTraceTitle([])).toBeUndefined()
  })
})
