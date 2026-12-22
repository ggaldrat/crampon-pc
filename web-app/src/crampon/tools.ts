/**
 * Crampon : branchement du code commun (crampon-commun, partagé avec l'appli
 * téléphone) sur la version ordinateur. Ici seulement ce qui est propre au PC :
 * l'accès au réseau (plugin http de Tauri, qui envoie le User-Agent) et les
 * outils proposés (pas de read_url sur PC pour l'instant).
 */
import { fetch as httpFetch } from '@tauri-apps/plugin-http'
import {
  TOOL_SPECS,
  prepareTurn,
  runCalculate,
  runDatetime,
  runWikipedia,
  type FetchJson,
  type TurnPlan,
} from '@crampon/commun'

export const CRAMPON_TOOLS = true

export const CRAMPON_TOOL_NAMES = new Set(['calculate', 'datetime', 'wikipedia'])

export const isCramponTool = (name: string) => CRAMPON_TOOLS && CRAMPON_TOOL_NAMES.has(name)

export const CRAMPON_TOOL_DEFINITIONS: Record<string, { description: string; inputSchema: Record<string, unknown> }> =
  Object.fromEntries(
    Object.values(TOOL_SPECS).map((t) => [t.name, { description: t.description, inputSchema: t.parameters }])
  )

export const tauriFetchJson: FetchJson = async (url, init) => {
  const res = await httpFetch(url, { method: 'GET', headers: init.headers, signal: init.signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const locale = () => (typeof navigator !== 'undefined' ? navigator.language : 'fr')

/** Le tour à venir : outils à montrer et renseignements ajoutés d'office. */
export async function planTurn(question: string, signal?: AbortSignal): Promise<TurnPlan> {
  const plan = await prepareTurn(question, { device: 'computer', locale: locale(), fetchJson: tauriFetchJson, signal })
  return { ...plan, tools: plan.tools.filter((t) => CRAMPON_TOOL_NAMES.has(t)) }
}

/**
 * Les renseignements ajoutés d'office vont en tête du dernier message de la
 * personne, pas dans la consigne : le début de l'invite reste identique d'un
 * tour à l'autre et llama.cpp n'a pas à tout relire.
 */
export function withNotes(question: string, notes: string[]): string {
  return notes.length === 0 ? question : `${notes.join('\n\n')}\n\nQuestion: ${question}`
}

export type CramponToolResult = { content?: string; error?: string }

export async function executeCramponTool(
  name: string,
  input: Record<string, unknown> | undefined,
  fetchJson: FetchJson = tauriFetchJson
): Promise<CramponToolResult> {
  const args = input ?? {}
  const out =
    name === 'calculate'
      ? runCalculate(args)
      : name === 'datetime'
        ? runDatetime(args)
        : name === 'wikipedia'
          ? await runWikipedia(args, { fetchJson, locale: locale() })
          : null
  if (!out) return { error: `unknown tool ${name}` }
  return out.ok ? { content: out.text } : { error: `${out.text}: ${out.error}` }
}
