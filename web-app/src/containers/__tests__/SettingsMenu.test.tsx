import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import userEvent from '@testing-library/user-event'
import SettingsMenu from '../SettingsMenu'
import { useNavigate, useMatches } from '@tanstack/react-router'
import { useModelProvider } from '@/hooks/useModelProvider'

vi.mock('@/lib/version', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/version')>()),
  isCoworkEnabled: () => channel.cowork,
}))

// Mock global platform constants - simulate desktop (Tauri) environment
const channel = vi.hoisted(() => ({ cowork: true }))

Object.defineProperty(global, 'IS_IOS', { value: false, writable: true })
Object.defineProperty(global, 'IS_ANDROID', { value: false, writable: true })
Object.defineProperty(global, 'IS_WEB_APP', { value: false, writable: true })

// Mock dependencies
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, className }: any) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useMatches: vi.fn(),
  useNavigate: vi.fn(),
}))

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}))

vi.mock('@/hooks/useGeneralSetting', () => ({
  useGeneralSetting: vi.fn(() => ({})),
}))

vi.mock('@/hooks/useModelProvider', () => ({
  useModelProvider: vi.fn(() => ({
    providers: [
      {
        provider: 'openai',
        active: true,
        models: [],
      },
      {
        provider: 'llama.cpp',
        active: true,
        models: [],
      },
    ],
    addProvider: vi.fn(),
  })),
}))

vi.mock('@/containers/dialogs', () => ({
  AddProviderDialog: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}))

vi.mock('@/lib/utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/utils')>()),
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
  getProviderTitle: (provider: { provider: string }) => provider.provider,
  isLocalProvider: (provider: string) =>
    provider === 'llama.cpp' || provider === 'mlx',
}))

vi.mock('@/containers/ProvidersAvatar', () => ({
  default: ({ provider }: { provider: any }) => (
    <div data-testid={`provider-avatar-${provider.provider}`}>
      {provider.provider}
    </div>
  ),
}))


describe('SettingsMenu', () => {
  const mockNavigate = vi.fn()
  const mockMatches = [
    {
      routeId: '/settings/general',
      params: {},
    },
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    channel.cowork = true

    vi.mocked(useNavigate).mockReturnValue(mockNavigate)
    vi.mocked(useMatches).mockReturnValue(mockMatches)
    vi.mocked(useModelProvider).mockReturnValue({
      providers: [
        { provider: 'openai', active: true, models: [] },
        { provider: 'llama.cpp', active: true, models: [] },
      ],
      addProvider: vi.fn(),
    })
  })

  // Crampon : le menu ne garde que les pages utiles hors ligne, et le seul
  // fournisseur llama.cpp (liste validée le 21/12/2026, voir crampon/config.ts).
  it('renders the pages Crampon keeps', () => {
    render(<SettingsMenu />)
    for (const key of [
      'common:general',
      'common:appearance',
      'common:keyboardShortcuts',
      'common:hardware',
      'common:mcp-servers',
    ]) {
      expect(screen.getByText(key)).toBeInTheDocument()
    }
  })

  it('leaves out the pages Crampon removes', () => {
    render(<SettingsMenu />)
    for (const key of [
      'common:assistants',
      'common:attachments',
      'common:local_api_server',
      'common:https_proxy',
      'common:web_search',
      'common:agentSettings',
      'common:privacy',
      'common:extensions',
      'common:claude_code',
    ]) {
      expect(screen.queryByText(key)).not.toBeInTheDocument()
    }
  })

  it('lists llama.cpp and no remote provider', () => {
    vi.mocked(useModelProvider).mockReturnValue({
      providers: [
        { provider: 'openai', active: true, models: [] },
        { provider: 'llama.cpp', active: true, models: [] },
        { provider: 'anthropic', active: false, models: [] },
      ],
      addProvider: vi.fn(),
    })
    render(<SettingsMenu />)
    expect(screen.getByTestId('provider-avatar-llama.cpp')).toBeInTheDocument()
    expect(screen.queryByTestId('provider-avatar-openai')).not.toBeInTheDocument()
    expect(screen.queryByTestId('provider-avatar-anthropic')).not.toBeInTheDocument()
    expect(screen.queryByText('common:remoteProviders')).not.toBeInTheDocument()
    expect(screen.queryByText('common:hiddenProviders')).not.toBeInTheDocument()
  })

  it('navigates to llama.cpp when it is clicked', async () => {
    const user = userEvent.setup()
    render(<SettingsMenu />)
    const llamaCpp = screen
      .getByTestId('provider-avatar-llama.cpp')
      .closest('div[class*="cursor-pointer"]')
    await user.click(llamaCpp!)
    expect(mockNavigate).toHaveBeenCalled()
  })
})
