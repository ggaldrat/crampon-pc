import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import '@testing-library/jest-dom'

// ---- Module mocks ----------------------------------------------------------

const hoisted = vi.hoisted(() => ({
  janModel: null as any,
  metadataError: null as any,
  fetchLatestJanModel: vi.fn(),
  downloadStore: {
    downloads: {} as Record<string, any>,
    localDownloadingModels: new Set<string>(),
    addLocalDownloadingModel: vi.fn(),
  },
  providersMock: {
    getProviderByName: vi.fn(() => ({ models: [] })),
    selectModelProvider: vi.fn(),
    setProviders: vi.fn(),
  },
  pullModelWithMetadataMock: vi.fn(),
  startEngineSetupMock: vi.fn().mockResolvedValue(undefined),
  verifyGpuOffloadMock: vi.fn(),
  verifyEmbeddingModelMock: vi.fn(),
  getHardwareInfoMock: vi.fn(),
  navigateMock: vi.fn(),
  productAnalyticPrompt: false,
  eventHandlers: {} as Record<string, any>,
  huggingfaceToken: 'hf-token',
  toastMock: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: hoisted.toastMock }))

vi.mock('@/hooks/useModelProvider', () => ({
  useModelProvider: () => hoisted.providersMock,
}))

vi.mock('@/hooks/useDownloadStore', () => ({
  useDownloadStore: () => hoisted.downloadStore,
}))

vi.mock('@/hooks/useServiceHub', () => {
  const stub = () => ({
    models: () => ({
      isModelSupported: vi.fn().mockResolvedValue('GREEN'),
      pullModelWithMetadata: hoisted.pullModelWithMetadataMock,
      startEngineSetup: hoisted.startEngineSetupMock,
      verifyGpuOffload: hoisted.verifyGpuOffloadMock,
      verifyEmbeddingModel: hoisted.verifyEmbeddingModelMock,
    }),
    providers: () => ({
      getProviders: vi.fn().mockResolvedValue([]),
    }),
    hardware: () => ({ getHardwareInfo: hoisted.getHardwareInfoMock }),
  })
  return { useServiceHub: stub, getServiceHub: stub }
})

// Crampon : l'accueil prend son modèle dans les règles Crampon.
vi.mock('@/crampon/useCramponModel', () => ({
  useCramponModel: () => ({
    model: hoisted.janModel,
    error: hoisted.metadataError,
    fetchLatestJanModel: hoisted.fetchLatestJanModel,
  }),
}))

vi.mock('@/hooks/useAnalytic', () => ({
  useAnalytic: () => ({
    productAnalyticPrompt: hoisted.productAnalyticPrompt,
    setProductAnalytic: vi.fn(),
    setProductAnalyticPrompt: vi.fn(),
  }),
}))

vi.mock('@/hooks/useGeneralSetting', () => ({
  useGeneralSetting: (selector: any) =>
    selector({ huggingfaceToken: hoisted.huggingfaceToken }),
}))

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({
    t: (k: string, opts?: any) => opts?.defaultValue ?? k,
  }),
}))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => hoisted.navigateMock,
}))

vi.mock('@janhq/core', () => ({
  AppEvent: { onModelImported: 'onModelImported' },
  DownloadEvent: { onFileDownloadSuccess: 'onFileDownloadSuccess' },
  events: {
    on: vi.fn((name: string, handler: any) => {
      hoisted.eventHandlers[name] = handler
    }),
    off: vi.fn(),
  },
}))

vi.mock('@/constants/localStorage', () => ({
  localStorageKey: {
    modelSupportCache: 'msc',
    setupCompleted: 'sc',
    lastUsedModel: 'lum',
  },
  CACHE_EXPIRY_MS: 60000,
}))

vi.mock('@/constants/routes', () => ({
  route: { home: '/', hub: { index: '/hub/' } },
}))

vi.mock('@/constants/models', () => ({
  SETUP_SCREEN_QUANTIZATIONS: ['q4_k_m', 'q8_0'],
}))

vi.mock('@/containers/HeaderPage', () => ({
  default: () => <header data-testid="header-page" />,
}))
vi.mock('../HeaderPage', () => ({
  default: () => <header data-testid="header-page" />,
}))

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...rest }: any) => (
    <button onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  ),
}))

import SetupScreen from '../SetupScreen'

const sampleModel = {
  model_name: 'jan-model',
  display_name: 'Jan Model',
  quants: [
    { model_id: 'jan-q4_k_m', path: '/models/q4', file_size: '2 GB' },
    { model_id: 'jan-q8_0', path: '/models/q8', file_size: '4 GB' },
  ],
  mmproj_models: [{ model_id: 'mmproj-f16', path: '/mmproj' }],
}

// The readiness probes resolve after mount, so flush them before asserting to
// keep pending state updates out of the test.
const renderSetup = async () => {
  const utils = render(<SetupScreen />)
  await act(async () => {})
  return utils
}

// Crampon : une seule page (accueil expéditif, 22/12/2026).
const renderStarted = renderSetup
const renderPastSetup = renderSetup

const currentPage = () =>
  screen.getByTestId('setup-wizard').getAttribute('data-page')

describe('SetupScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hoisted.janModel = sampleModel
    hoisted.metadataError = null
    hoisted.productAnalyticPrompt = false
    hoisted.downloadStore.downloads = {}
    hoisted.downloadStore.localDownloadingModels = new Set()
    hoisted.providersMock.getProviderByName.mockReturnValue({ models: [] })
    hoisted.eventHandlers = {}
    // Healthy by default, so the wizard settles on the model page; individual
    // tests opt into a warning to hold an earlier page.
    hoisted.getHardwareInfoMock.mockResolvedValue({
      cpu: { name: 'Ryzen 7 5800X' },
      gpus: [{ name: 'RTX 4070', driver_version: '550.54' }],
    })
    hoisted.verifyGpuOffloadMock.mockResolvedValue({
      status: 'ok',
      backend: 'linux-cuda-12-common_cpus-x64',
      gpuExpected: true,
      engineDeviceCount: 1,
    })
    hoisted.verifyEmbeddingModelMock.mockResolvedValue({
      status: 'ok',
      modelId: 'sentence-transformer-mini',
      dimension: 384,
    })
    localStorage.clear()
  })

  it('renders the header page component', async () => {
    await renderStarted()
    expect(screen.getByTestId('header-page')).toBeInTheDocument()
  })

  it('calls fetchLatestJanModel on mount', async () => {
    await renderStarted()
    expect(hoisted.fetchLatestJanModel).toHaveBeenCalledWith(true)
  })

  // Crampon : le moteur est sondé, jamais le modèle d'embedding.
  it('runs the engine probe and not the embedding one on mount', async () => {
    await renderStarted()
    expect(hoisted.verifyGpuOffloadMock).toHaveBeenCalled()
    expect(hoisted.verifyEmbeddingModelMock).not.toHaveBeenCalled()
  })

  it('routes all visible copy through i18n', async () => {
    await renderStarted()
    expect(screen.queryByText('Hey, welcome to Jan!')).not.toBeInTheDocument()
    expect(screen.queryByText('Recommended model')).not.toBeInTheDocument()
  })

  describe('single card', () => {
    it('provisions the engine on mount, without a page of its own', async () => {
      await renderSetup()
      expect(hoisted.startEngineSetupMock).toHaveBeenCalledTimes(1)
      expect(currentPage()).toBe('model')
    })

    it('shows the logo, the tagline and the Best for badge', async () => {
      await renderSetup()
      expect(screen.getByText('Private AI, on this computer.')).toBeInTheDocument()
      expect(screen.getByText('Best for this computer')).toBeInTheDocument()
      expect(screen.getByText('Jan Model')).toBeInTheDocument()
      expect(screen.getByText('2 GB')).toBeInTheDocument()
    })

    it('shows dependency install advice inline', async () => {
      hoisted.verifyGpuOffloadMock.mockResolvedValue({
        status: 'warning',
        backend: 'linux-vulkan',
        gpuExpected: true,
        engineDeviceCount: 0,
        problem: 'missingLibraries',
        missingLibraries: ['libvulkan.so.1'],
      })
      await renderSetup()
      await waitFor(() =>
        expect(screen.getByTestId('setup-page-warning')).toBeInTheDocument()
      )
    })
  })

  describe('model page', () => {
    it('offers exactly one model card', async () => {
      await renderPastSetup()
      expect(screen.getAllByTestId('setup-model-card')).toHaveLength(1)
    })

    it('renders the card before the metadata lands', async () => {
      hoisted.janModel = null

      await renderPastSetup()

      expect(screen.getByTestId('setup-model-card')).toBeInTheDocument()
    })

    // The action belongs with the model it acts on.
    it('puts the download action on the card', async () => {
      await renderPastSetup()

      expect(screen.getByTestId('setup-model-card')).toContainElement(
        screen.getByTestId('setup-download')
      )
    })

    it('downloads from the card action', async () => {
      await renderPastSetup()
      fireEvent.click(screen.getByTestId('setup-download'))

      await waitFor(() =>
        expect(hoisted.pullModelWithMetadataMock).toHaveBeenCalledWith(
          'jan-q4_k_m',
          '/models/q4',
          '/mmproj',
          'hf-token',
          true
        )
      )
    })

    // Matches the Hub: the button gives way to a progress bar rather than
    // sitting there looking pressable.
    it('replaces the action with progress while downloading', async () => {
      hoisted.downloadStore.downloads = {
        'jan-q4_k_m': {
          name: 'jan-q4_k_m',
          progress: 0.25,
          current: 500_000_000,
          total: 2_000_000_000,
        },
      }

      await renderPastSetup()

      expect(screen.queryByTestId('setup-download')).not.toBeInTheDocument()
      expect(screen.getByText('Downloading · 25%')).toBeInTheDocument()
    })

    // Crampon : pas de Hub.
    it('offers no way to the Hub', async () => {
      await renderPastSetup()
      expect(screen.queryByText('setup:exploreHub')).not.toBeInTheDocument()
    })

    it('queues the download until the metadata lands, keeping the HF token', async () => {
      hoisted.janModel = null
      const { rerender } = await renderPastSetup()

      fireEvent.click(screen.getByTestId('setup-download'))
      expect(hoisted.pullModelWithMetadataMock).not.toHaveBeenCalled()

      hoisted.janModel = sampleModel
      await act(async () => {
        rerender(<SetupScreen />)
      })

      await waitFor(() =>
        expect(hoisted.pullModelWithMetadataMock).toHaveBeenCalledWith(
          'jan-q4_k_m',
          '/models/q4',
          '/mmproj',
          'hf-token',
          true
        )
      )
    })

    it('shows an error toast when the queued download loses its metadata', async () => {
      hoisted.janModel = null
      const { rerender } = await renderPastSetup()
      fireEvent.click(screen.getByTestId('setup-download'))

      hoisted.metadataError = new Error('fail')
      await act(async () => {
        rerender(<SetupScreen />)
      })

      expect(hoisted.toastMock.error).toHaveBeenCalled()
    })

    it('does not start a download on its own', async () => {
      await renderPastSetup()
      expect(hoisted.pullModelWithMetadataMock).not.toHaveBeenCalled()
    })
  })

  describe('leaving setup', () => {
    it('completes once the model is imported', async () => {
      hoisted.providersMock.selectModelProvider.mockReturnValue({
        id: 'jan-q4_k_m',
      })

      await renderPastSetup()
      await act(async () => {
        await hoisted.eventHandlers['onModelImported']({
          modelId: 'jan-q4_k_m',
        })
      })

      await waitFor(() => expect(hoisted.navigateMock).toHaveBeenCalled())
      expect(localStorage.getItem('sc')).toBe('true')
    })

    it('ignores an import of an unrelated model', async () => {
      await renderPastSetup()
      await act(async () => {
        await hoisted.eventHandlers['onModelImported']({
          modelId: 'some-other',
        })
      })

      expect(hoisted.navigateMock).not.toHaveBeenCalled()
    })

    // A model already on disk leaves no import event to wait for.
    it('completes without an import event when the model is already installed', async () => {
      hoisted.providersMock.getProviderByName.mockReturnValue({
        models: [{ id: 'jan-q4_k_m' }],
      })

      await renderPastSetup()

      await waitFor(() => expect(hoisted.navigateMock).toHaveBeenCalled())
      expect(hoisted.pullModelWithMetadataMock).not.toHaveBeenCalled()
    })

  })
})
