/**
 * Crampon : rapports de développement du PC, au même format que le téléphone
 * (Reporter du code commun, même serveur). Envoyés par le greffon HTTP de
 * Tauri (pas de CORS), file gardée dans localStorage. Versions d'essai.
 */
import { fetch as httpFetch } from '@tauri-apps/plugin-http'
import { Reporter } from '@crampon/commun'
import { getVersion } from '@tauri-apps/api/app'
import { getServiceHub } from '@/hooks/useServiceHub'

const FLUSH_EVERY_MS = 5 * 60 * 1000

let reporter: Reporter | null = null

const getReporter = (): Reporter => {
  reporter ??= new Reporter({
    post: async (url, body) => {
      const r = await httpFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })
      return r.ok
    },
    load: async (k) => localStorage.getItem(k),
    save: async (k, v) => localStorage.setItem(k, v),
  })
  return reporter
}

export const cramponReport = (
  type: string,
  data: Record<string, unknown> = {}
): void => {
  try {
    getReporter().report(type, data)
  } catch {
    // Les rapports ne doivent jamais gêner l'appli.
  }
}

export const cramponReporter = (): Reporter => getReporter()

const MB = 1024 * 1024

/** Au démarrage : machine, puis envoi régulier ; erreurs non rattrapées. */
export async function startCramponReports(): Promise<void> {
  const r = getReporter()
  window.addEventListener('error', (e) =>
    r.reportError('js_error', e.error ?? e.message)
  )
  window.addEventListener('unhandledrejection', (e) =>
    r.reportError('js_error', e.reason)
  )
  window.addEventListener('beforeunload', () => void r.flush())
  setInterval(() => void r.flush(), FLUSH_EVERY_MS)
  try {
    // Les services de Jan ne sont prêts qu'un peu après le lancement.
    let hw = null
    for (let i = 0; ; i++) {
      try {
        hw = await getServiceHub().hardware().getHardwareInfo()
        break
      } catch (error) {
        if (i >= 30) throw error
        await new Promise((r) => setTimeout(r, 1000))
      }
    }
    const usage = await getServiceHub()
      .hardware()
      .getSystemUsage()
      .catch(() => null)
    r.report('app_start', {
      // version de l'AppImage (VERSION est celle de Jan)
      app: await getVersion().catch(() => VERSION),
      os: hw ? `${hw.os_type} ${hw.os_name}` : 'linux',
      cpu: hw?.cpu?.name,
      cores: hw?.cpu?.core_count,
      // octets, comme sur le téléphone
      totalMemory: hw ? (hw.ram?.total || hw.total_memory) * MB : undefined,
      availableMemory: hw?.ram?.available
        ? hw.ram.available * MB
        : usage && usage.total_memory
          ? (usage.total_memory - usage.used_memory) * MB
          : undefined,
      gpus: hw?.gpus.map((g) => ({
        name: g.name,
        type: g.vulkan_info?.device_type ?? (g.nvidia_info ? 'nvidia' : ''),
        memory: g.total_memory * MB,
      })),
    })
  } catch (error) {
    r.reportError('app_start_error', error)
  }
  void r.flush()
}
