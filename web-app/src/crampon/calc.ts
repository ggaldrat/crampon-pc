/**
 * Crampon : calculatrice sans eval ni dépendance. Nombres, + - * / ^ %,
 * parenthèses, et quelques fonctions. La normalisation est celle du
 * téléphone (pocketpal-ai CalculateEngine.normalizeExpression).
 */
export const normalizeExpression = (expression: string): string =>
  expression
    .replace(/[×✕·]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/[−–]/g, '-')
    .replace(/\*\*/g, '^')
    .replace(/(\d)[\s  ](?=\d{3}(?!\d))/g, '$1')
    .replace(/\b\d{1,3}(?:,\d{3}){2,}\b/g, (m) => m.replace(/,/g, ''))
    .replace(/(\d),(\d)/g, (m, a, b, offset, all) =>
      /[a-z]\s*\([^)]*$/i.test(all.slice(0, offset)) ? m : `${a}.${b}`
    )
    .replace(/(\d+(?:\.\d+)?)\s*%(?!\s*[\d(])/g, '($1/100)')
    .replace(/\)\s*(?:of|de|del)\s+/gi, ') * ')

const FUNCTIONS: Record<string, (...x: number[]) => number> = {
  sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor,
  ceil: Math.ceil, exp: Math.exp, ln: Math.log, log: Math.log10,
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  min: Math.min, max: Math.max,
}
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E }

/** Valeur de l'expression, ou une exception si elle n'est pas un calcul. */
export function evaluate(input: string): number {
  const s = normalizeExpression(input)
  let i = 0
  const peek = () => {
    while (s[i] === ' ' || s[i] === '\t') i++
    return s[i]
  }
  const expect = (c: string) => {
    if (peek() !== c) throw new Error(`expected "${c}"`)
    i++
  }
  const sum = (): number => {
    let v = product()
    for (let c = peek(); c === '+' || c === '-'; c = peek()) {
      i++
      v = c === '+' ? v + product() : v - product()
    }
    return v
  }
  const product = (): number => {
    let v = unary()
    for (let c = peek(); c === '*' || c === '/' || c === '%'; c = peek()) {
      i++
      const r = unary()
      v = c === '*' ? v * r : c === '/' ? v / r : v % r
    }
    return v
  }
  const unary = (): number => {
    const c = peek()
    if (c === '-') { i++; return -unary() }
    if (c === '+') { i++; return unary() }
    return power()
  }
  const power = (): number => {
    const b = atom()
    if (peek() === '^') { i++; return Math.pow(b, unary()) }
    return b
  }
  const atom = (): number => {
    const c = peek()
    if (c === '(') { i++; const v = sum(); expect(')'); return v }
    const num = /^\d+(?:\.\d+)?(?:e[+-]?\d+)?|^\.\d+/i.exec(s.slice(i))
    if (num) { i += num[0].length; return parseFloat(num[0]) }
    const name = /^[a-z]+/i.exec(s.slice(i))
    if (name) {
      const n = name[0].toLowerCase()
      i += name[0].length
      if (n in FUNCTIONS && peek() === '(') {
        i++
        const args = [sum()]
        while (peek() === ',') { i++; args.push(sum()) }
        expect(')')
        return FUNCTIONS[n](...args)
      }
      if (n in CONSTANTS) return CONSTANTS[n]
      throw new Error(`unknown name "${name[0]}"`)
    }
    throw new Error(c === undefined ? 'unexpected end' : `unexpected "${c}"`)
  }
  const v = sum()
  if (peek() !== undefined) throw new Error(`unexpected "${s[i]}"`)
  if (!Number.isFinite(v)) throw new Error('not a finite number')
  return v
}
