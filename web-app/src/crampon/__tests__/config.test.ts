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
    ]) {
      expect(isCramponRemovedPath(p)).toBe(true)
    }
  })

  it('laisse passer les pages gardées', () => {
    for (const p of [
      '/',
      '/threads/t1',
      '/settings/general',
      '/settings/hardware',
      '/settings/mcp-servers',
      '/settings/providers/llamacpp',
      '/logs',
      '/system-monitor',
      // un préfixe ne doit pas attraper une page voisine
      '/hubble',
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
