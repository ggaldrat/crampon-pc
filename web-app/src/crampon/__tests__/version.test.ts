import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CRAMPON_VERSION } from '@crampon/commun'

// Le numéro de l'AppImage doit suivre celui du code commun (0.12 → 0.12.0).
describe('Crampon : version', () => {
  it('tauri.conf.json et Cargo.toml portent le numéro commun', () => {
    const conf = JSON.parse(
      readFileSync(resolve(__dirname, '../../../../src-tauri/tauri.conf.json'), 'utf8')
    )
    expect(conf.version).toBe(`${CRAMPON_VERSION}.0`)
    const cargo = readFileSync(resolve(__dirname, '../../../../src-tauri/Cargo.toml'), 'utf8')
    expect(cargo).toContain(`version = "${CRAMPON_VERSION}.0"`)
  })
})
