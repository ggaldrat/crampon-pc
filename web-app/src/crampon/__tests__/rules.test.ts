import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describeMachine, parseRules, pickModel, toCatalogModel } from '../rules'
import type { HardwareData } from '@/hooks/useHardware'

const rules = parseRules(
  readFileSync(resolve(__dirname, '../../../../src-tauri/src/core/crampon/rules.pc.v1.json'), 'utf8')
)!

const hw = (ramMb: number, gpus: HardwareData['gpus'] = []): HardwareData => ({
  cpu: { arch: 'x86_64', core_count: 4, extensions: [], name: 'cpu', usage: 0 },
  gpus,
  os_type: 'linux',
  os_name: 'Ubuntu',
  total_memory: ramMb,
})

const gpu = (type: string, mb: number) => ({
  name: 'gpu',
  total_memory: mb,
  vendor: 'x',
  uuid: 'u',
  driver_version: '1',
  nvidia_info: null,
  vulkan_info: { index: 0, device_id: 0, device_type: type, api_version: '1.3' },
})

describe('Crampon : choix du modèle', () => {
  it('lit les règles livrées', () => {
    expect(rules.min_tg_tok_s).toBe(3.5)
  })

  it('ThinkPad de Guillaume (7,6 Go, HD 620) : LFM3, puis MiniCPM5', () => {
    const p = pickModel(rules, describeMachine(hw(7800, [gpu('IntegratedGpu', 3900)])))
    expect(p?.tier).toBe('petite')
    expect(p?.key).toBe('lfm3-1.7b')
    expect(p?.fallbacks).toEqual(['minicpm5-1b'])
  })

  it('la mémoire d’une puce intégrée ne compte pas comme carte graphique', () => {
    expect(describeMachine(hw(16000, [gpu('IntegratedGpu', 8000)])).vramGb).toBe(0)
  })

  it('16 Go sans carte : Qwen3.5 4B', () => {
    expect(pickModel(rules, describeMachine(hw(15800)))?.key).toBe('qwen3.5-4b')
  })

  it('8 Go avec une carte de 6 Go : gamme moyenne', () => {
    expect(pickModel(rules, describeMachine(hw(7800, [gpu('DiscreteGpu', 6144)])))?.key).toBe('qwen3.5-4b')
  })

  it('16 Go et carte de 8 Go : Qwen3.5 9B', () => {
    expect(pickModel(rules, describeMachine(hw(16000, [gpu('DiscreteGpu', 8192)])))?.key).toBe('qwen3.5-9b')
  })

  it('2 Go : seul MiniCPM5 tient', () => {
    expect(pickModel(rules, describeMachine(hw(2048)))?.key).toBe('minicpm5-1b')
  })

  it('un modèle écarté par l’essai laisse place au suivant', () => {
    expect(pickModel(rules, describeMachine(hw(7800)), ['lfm3-1.7b'])?.key).toBe('minicpm5-1b')
  })

  it('donne une adresse Hugging Face directe', () => {
    const c = toCatalogModel(rules.models['lfm3-1.7b'])
    expect(c.quants?.[0].path).toBe(
      'https://huggingface.co/LiquidAI/LFM3-1.7B-GGUF/resolve/main/LFM3-1.7B-Q4_K_M.gguf'
    )
    expect(c.quants?.[0].file_size).toBe('1.0 GB')
  })

  it('refuse un fichier d’un autre format', () => {
    expect(parseRules('{"schema":"x"}')).toBeNull()
    expect(parseRules('pas du json')).toBeNull()
  })
})
