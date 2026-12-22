import { describe, it, expect } from 'vitest'
import { isCramponProvider, isCramponRemovedPath } from '@/crampon/config'

describe('Crampon : pages retirées', () => {
  it('redirige les pages retirées et leurs sous-pages', () => {
    for (const p of [
      '/hub',
      '/hub/unsloth/Qwen3.5-2B-GGUF',
      '/project/abc',
      '/cowork/s1',
      '/artifacts',
      '/local-api-server/logs',
      '/settings/privacy',
      '/settings/web-search',
      '/settings/extensions/jan.rag',
      '/settings/claude-code',
      // tous les réglages cachés (22/12/2026)
      '/settings/general',
      '/settings/hardware',
      '/settings/providers/llamacpp',
    ]) {
      expect(isCramponRemovedPath(p)).toBe(true)
    }
  })

  it('laisse passer les pages gardées', () => {
    for (const p of [
      '/',
      '/threads/t1',
      '/logs',
      '/system-monitor',
      // un préfixe ne doit pas attraper une page voisine
      '/hubble',
      '/settingsx',
    ]) {
      expect(isCramponRemovedPath(p)).toBe(false)
    }
  })

  it('ne garde que llama.cpp comme fournisseur', () => {
    expect(isCramponProvider('llamacpp')).toBe(true)
    expect(isCramponProvider('openai')).toBe(false)
    expect(isCramponProvider('huggingface')).toBe(false)
  })
})

describe('Crampon : consigne', () => {
  it("est la même dans l'interface et dans l'extension assistant", async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const { CRAMPON_INSTRUCTIONS } = await import('@/crampon/config')
    const src = readFileSync(
      resolve(__dirname, '../../../../extensions/assistant-extension/src/index.ts'),
      'utf8'
    )
    expect(src).toContain('instructions: `' + CRAMPON_INSTRUCTIONS + '`')
  })

  it("remplace celle de Jan dans l'assistant par défaut", async () => {
    const { defaultAssistant } = await import('@/hooks/useAssistant')
    expect(defaultAssistant.name).toBe('Crampon')
    expect(defaultAssistant.instructions).not.toContain('tool caller')
  })
})
