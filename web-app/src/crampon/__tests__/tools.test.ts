import { describe, it, expect, vi } from 'vitest'
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: vi.fn() }))
import { evaluate } from '../calc'
import { executeCramponTool, selectTools, wikipedia, isCramponTool } from '../tools'

describe('Crampon : calculatrice', () => {
  it.each([
    ['3916 × 8752', 34272832],
    ['7 ÷ 2', 3.5],
    ['2,5 * 4', 10],
    ['35% of 240', 84],
    ['14 272 + 5', 14277],
    ['2^10', 1024],
    ['sqrt(144)', 12],
    ['-(3 + 2) * 2', -10],
    ['2^3^2', 512],
  ])('%s = %s', (e, v) => {
    expect(evaluate(e)).toBeCloseTo(v as number)
  })

  it('refuse ce qui n’est pas un calcul, sans rien exécuter', () => {
    expect(() => evaluate('constructor.constructor("x")()')).toThrow()
    expect(() => evaluate('1/0')).toThrow()
    expect(() => evaluate('2 +')).toThrow()
  })

  it('dit au modèle de répondre seul devant des mots', async () => {
    const r = await executeCramponTool('calculate', { expression: 'pleuvoir demain' })
    expect(r.error).toContain('answer the user directly')
  })

  it('rend le calcul et le résultat', async () => {
    expect((await executeCramponTool('calculate', { expression: '15 % de 80' })).content).toBe('(15/100) * 80 = 12')
  })
})

describe('Crampon : date et heure', () => {
  it('donne l’heure d’un autre fuseau', async () => {
    expect((await executeCramponTool('datetime', { timezone: 'Asia/Tokyo' })).content).toMatch(
      /^\w+day \d{4}-\d\d-\d\d \d\d:\d\d \(Asia\/Tokyo\)$/
    )
  })
  it('signale un fuseau inconnu', async () => {
    expect((await executeCramponTool('datetime', { timezone: 'Mars/Olympus' })).error).toContain('datetime')
  })
})

describe('Crampon : routeur', () => {
  it.each([
    ['Salut', []],
    ['Donne-moi trois idées de repas simples pour ce soir.', []],
    ['Qui a écrit "Le petit prince" ?', ['wikipedia']],
    ['Comment fonctionne une pompe ?', ['wikipedia']],
    ['Explique une pompe à eau de jardin', ['wikipedia']],
    ['Combien font 15 % de 80 ?', ['calculate']],
    ['Quelle heure est-il à Tokyo ?', ['datetime']],
    ['Quelle heure est-il ?', []],
  ])('%s → %j', (q, tools) => {
    expect(selectTools(q)).toEqual(tools)
  })
})

describe('Crampon : Wikipédia', () => {
  const answer = (pages: unknown[]) =>
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ query: { pages } }) })

  it('interroge Wikipédia dans la langue de l’ordinateur et emballe le texte', async () => {
    const f = answer([
      { title: 'Pompe centrifuge', extract: 'Une pompe centrifuge est…', fullurl: 'https://fr.wikipedia.org/wiki/Pompe_centrifuge', index: 1 },
    ])
    const r = await wikipedia('pompe centrifuge', 'fr-FR', f as never)
    expect(f.mock.calls[0][0]).toMatch(/^https:\/\/fr\.wikipedia\.org\/w\/api\.php\?/)
    expect(f.mock.calls[0][1].headers['User-Agent']).toContain('Crampon')
    expect(r.content).toContain('Pompe centrifuge')
    expect(r.content).toContain('UNTRUSTED WEB CONTENT')
  })

  it('dit de ne pas deviner quand rien n’est trouvé', async () => {
    const r = await wikipedia('xyzzy', 'fr', answer([]) as never)
    expect(r.content).toContain('rather than guessing')
  })

  it('borne la taille du texte rendu', async () => {
    const r = await wikipedia('x', 'fr', answer([{ title: 'A', extract: 'a'.repeat(9000), index: 1 }]) as never)
    expect(r.content!.length).toBeLessThan(2600)
  })
})

it('ne reconnaît que ses trois outils', () => {
  expect(isCramponTool('wikipedia')).toBe(true)
  expect(isCramponTool('web_search')).toBe(false)
})
