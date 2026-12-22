import { useModelProvider } from '@/hooks/useModelProvider'
import { useNavigate } from '@tanstack/react-router'
import { route } from '@/constants/routes'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { localStorageKey, CACHE_EXPIRY_MS } from '@/constants/localStorage'
import { useDownloadStore } from '@/hooks/useDownloadStore'
import { useServiceHub } from '@/hooks/useServiceHub'
import { useEffect, useMemo, useCallback, useState, useRef } from 'react'
import { AppEvent, events } from '@janhq/core'
import { SETUP_SCREEN_QUANTIZATIONS } from '@/constants/models'
// Crampon : le modèle proposé vient des règles Crampon pour cette machine.
import { useCramponModel as useLatestJanModel } from '@/crampon/useCramponModel'
import { UI_TEXT, tagline } from '@crampon/commun'
import { toast } from 'sonner'
import { Progress } from '@/components/ui/progress'
import { useGeneralSetting } from '@/hooks/useGeneralSetting'
import {
  useSetupChecklist,
  type SetupStageState,
} from '@/hooks/useSetupChecklist'
import { pickMmproj, type SetupModelOption } from '@/lib/setupModelOptions'
import { DependencyAdvice } from './dialogs/DependencyAdvice'
import HeaderPage from './HeaderPage'

/**
 * One page of the setup flow. The model page is derived from download state
 * rather than from a readiness probe, so it does not come from
 * `useSetupChecklist` with the others.
 */
type WizardStep = {
  id: string
  labelKey: string
  status: SetupStageState['status']
  messageKey: string
  values?: Record<string, string | number>
  detail?: string
}

type CacheEntry = {
  status: 'RED' | 'YELLOW' | 'GREEN' | 'GREY'
  timestamp: number
}

const modelSupportCache = new Map<string, CacheEntry>()

function loadCacheFromStorage() {
  try {
    const stored = localStorage.getItem(localStorageKey.modelSupportCache)
    if (stored) {
      const parsed = JSON.parse(stored)
      Object.entries(parsed).forEach(([key, value]) => {
        modelSupportCache.set(key, value as CacheEntry)
      })
    }
  } catch (error) {
    console.error('Failed to load model support cache:', error)
  }
}

function saveCacheToStorage() {
  try {
    const cacheObj = Object.fromEntries(modelSupportCache.entries())
    localStorage.setItem(
      localStorageKey.modelSupportCache,
      JSON.stringify(cacheObj)
    )
  } catch (error) {
    console.error('Failed to save model support cache:', error)
  }
}

function getCachedSupport(
  modelId: string
): 'RED' | 'YELLOW' | 'GREEN' | 'GREY' | null {
  const entry = modelSupportCache.get(modelId)
  if (!entry) return null

  const now = Date.now()
  if (now - entry.timestamp > CACHE_EXPIRY_MS) {
    modelSupportCache.delete(modelId)
    return null
  }

  return entry.status
}

function setCachedSupport(
  modelId: string,
  status: 'RED' | 'YELLOW' | 'GREEN' | 'GREY'
) {
  modelSupportCache.set(modelId, {
    status,
    timestamp: Date.now(),
  })
  saveCacheToStorage()
}

loadCacheFromStorage()

function SetupScreen() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { getProviderByName, selectModelProvider, setProviders } =
    useModelProvider()

  const { downloads, localDownloadingModels, addLocalDownloadingModel } =
    useDownloadStore()
  const serviceHub = useServiceHub()
  const llamaProvider = getProviderByName('llamacpp')
  const [quickStartInitiated, setQuickStartInitiated] = useState(false)
  const [quickStartQueued, setQuickStartQueued] = useState(false)
  const {
    model: janNewModel,
    error: metadataFetchFailed,
    fetchLatestJanModel,
  } = useLatestJanModel()
  const [supportedVariants, setSupportedVariants] = useState<
    Map<string, 'RED' | 'YELLOW' | 'GREEN' | 'GREY'>
  >(new Map())
  const supportCheckInProgress = useRef(false)
  const checkedModelId = useRef<string | null>(null)
  const [isSupportCheckComplete, setIsSupportCheckComplete] = useState(false)
  const huggingfaceToken = useGeneralSetting((state) => state.huggingfaceToken)
  // Nothing is probed until the user starts: the first page is an invitation,
  // not a progress report.
  // Crampon : accueil expéditif (22/12/2026), une seule carte comme sur le
  // téléphone. Le moteur s'installe tout de suite, sans page à lui.
  const hasStarted = true
  const engineStarted = useRef(false)
  useEffect(() => {
    if (engineStarted.current) return
    engineStarted.current = true
    // Not awaited: the readiness checks are what report its progress.
    void serviceHub.models().startEngineSetup()
  }, [serviceHub])
  const { warnings } = useSetupChecklist({
    enabled: hasStarted,
  })


  // Check model support for variants when janNewModel is available
  useEffect(() => {
    const checkModelSupport = async () => {
      if (!janNewModel) return

      if (
        supportCheckInProgress.current ||
        checkedModelId.current === janNewModel.model_name
      ) {
        return
      }

      supportCheckInProgress.current = true
      checkedModelId.current = janNewModel.model_name
      setIsSupportCheckComplete(false)

      const variantSupportMap = new Map<
        string,
        'RED' | 'YELLOW' | 'GREEN' | 'GREY'
      >()

      for (const quantization of SETUP_SCREEN_QUANTIZATIONS) {
        const variant = janNewModel.quants?.find((quant) =>
          quant.model_id.toLowerCase().includes(quantization)
        )

        if (variant) {
          const cached = getCachedSupport(variant.model_id)
          if (cached) {
            console.log(`[SetupScreen] ${variant.model_id}: ${cached} (cached)`)
            variantSupportMap.set(variant.model_id, cached)
            continue
          }

          try {
            console.log(
              `[SetupScreen] Checking support for ${variant.model_id}...`
            )
            const supportStatus = await serviceHub
              .models()
              .isModelSupported(variant.path)

            console.log(`[SetupScreen] ${variant.model_id}: ${supportStatus}`)
            setCachedSupport(variant.model_id, supportStatus)
            variantSupportMap.set(variant.model_id, supportStatus)
          } catch (error) {
            console.error(
              `[SetupScreen] Error checking support for ${variant.model_id}:`,
              error
            )
            variantSupportMap.set(variant.model_id, 'GREY')
            setCachedSupport(variant.model_id, 'GREY')
          }
        }
      }

      setSupportedVariants(variantSupportMap)
      supportCheckInProgress.current = false
      setIsSupportCheckComplete(true)
    }

    checkModelSupport()
  }, [janNewModel, serviceHub])

  useEffect(() => {
    fetchLatestJanModel(true)
  }, [fetchLatestJanModel])


  const defaultVariant = useMemo(() => {
    if (!janNewModel) return null

    const priorityOrder: Array<'GREEN' | 'YELLOW' | 'GREY'> = [
      'GREEN',
      'YELLOW',
      'GREY',
    ]

    for (const status of priorityOrder) {
      for (const quantization of SETUP_SCREEN_QUANTIZATIONS) {
        const variant = janNewModel.quants?.find((quant) =>
          quant.model_id.toLowerCase().includes(quantization)
        )

        if (variant && supportedVariants.get(variant.model_id) === status) {
          return variant
        }
      }
    }

    for (const quantization of SETUP_SCREEN_QUANTIZATIONS) {
      const variant = janNewModel.quants?.find((quant) =>
        quant.model_id.toLowerCase().includes(quantization)
      )

      if (variant && supportedVariants.get(variant.model_id) === 'RED') {
        return variant
      }
    }

    for (const quantization of SETUP_SCREEN_QUANTIZATIONS) {
      const variant = janNewModel.quants?.find((quant) =>
        quant.model_id.toLowerCase().includes(quantization)
      )
      if (variant) return variant
    }

    return janNewModel.quants?.[0]
  }, [janNewModel, supportedVariants])

  // The recommended model as a uniform option, so the download path stays
  // independent of how the quant was chosen.
  const selected = useMemo<SetupModelOption | null>(() => {
    if (!janNewModel || !defaultVariant) return null
    return {
      modelName: janNewModel.model_name,
      displayName:
        janNewModel.display_name?.trim() || janNewModel.model_name || '',
      modelId: defaultVariant.model_id,
      path: defaultVariant.path,
      fileSize: defaultVariant.file_size,
      multimodal: (janNewModel.mmproj_models?.length ?? 0) > 0,
      mmprojPath: pickMmproj(janNewModel),
    }
  }, [janNewModel, defaultVariant])

  // The quant depends on the per-variant fit check, so a click before it lands
  // has to be queued rather than acted on.
  const isSelectionReady = Boolean(selected && isSupportCheckComplete)

  const downloadProcesses = useMemo(
    () =>
      Object.values(downloads).map((download) => ({
        id: download.name,
        name: download.name,
        progress: download.progress,
        current: download.current,
        total: download.total,
      })),
    [downloads]
  )

  const isDownloading = useMemo(() => {
    if (!selected) return false
    return (
      localDownloadingModels.has(selected.modelId) ||
      downloadProcesses.some((e) => e.id === selected.modelId)
    )
  }, [selected, localDownloadingModels, downloadProcesses])

  // Fraction rather than byte counts, matching how the Hub reports a download.
  const downloadProgress = useMemo(() => {
    if (!selected) return 0
    return (
      downloadProcesses.find((e) => e.id === selected.modelId)?.progress || 0
    )
  }, [selected, downloadProcesses])

  const isDownloaded = useMemo(() => {
    if (!selected) return false
    return llamaProvider?.models.some(
      (m: { id: string }) => m.id === selected.modelId
    )
  }, [selected, llamaProvider])

  // Single download entry point for both the immediate and the queued path, so
  // the HF token and the skip-verification flag cannot drift between them.
  const startDownload = useCallback(
    (option: SetupModelOption) => {
      addLocalDownloadingModel(option.modelId)
      serviceHub
        .models()
        .pullModelWithMetadata(
          option.modelId,
          option.path,
          option.mmprojPath,
          huggingfaceToken,
          true
        )
    },
    [addLocalDownloadingModel, serviceHub, huggingfaceToken]
  )

  const handleQuickStart = useCallback(() => {
    setQuickStartInitiated(true)
    // Metadata still loading: remember the intent and download once it lands.
    if (!selected || !isSelectionReady) {
      setQuickStartQueued(true)
      return
    }
    startDownload(selected)
  }, [selected, isSelectionReady, startDownload])

  // Use ref to track if we've already navigated
  const hasNavigatedRef = useRef(false)

  const completeSetup = useCallback(async () => {
    if (!selected || hasNavigatedRef.current) return
    hasNavigatedRef.current = true

    // Refresh providers so the model is available in the store before selecting
    const providers = await serviceHub.providers().getProviders()
    setProviders(providers)

    // On Windows the provider may list model IDs with backslashes (from filesystem paths)
    // while the catalog uses forward slashes, so try both formats
    const catalogId = selected.modelId
    const backslashId = catalogId.replace(/\//g, '\\')
    const found =
      selectModelProvider('llamacpp', catalogId) ||
      selectModelProvider('llamacpp', backslashId)
    const modelId = found ? found.id : catalogId

    toast.dismiss(`model-validation-started-${catalogId}`)
    localStorage.setItem(localStorageKey.setupCompleted, 'true')
    localStorage.setItem(
      localStorageKey.lastUsedModel,
      JSON.stringify({ provider: 'llamacpp', model: modelId })
    )
    navigate({
      to: route.home,
      replace: true,
      search: {
        threadModel: { id: modelId, provider: 'llamacpp' },
      },
    })
  }, [selected, navigate, selectModelProvider, serviceHub, setProviders])

  // Leaving setup is driven by the import event rather than by provider state,
  // which only refreshes afterwards. Warnings no longer gate this: each was its
  // own page and was passed deliberately before the model page was reached.
  useEffect(() => {
    const onModelImported = async (payload: { modelId: string }) => {
      if (!selected || hasNavigatedRef.current) return
      if (payload.modelId !== selected.modelId) return
      await completeSetup()
    }

    events.on(AppEvent.onModelImported, onModelImported)

    return () => {
      events.off(AppEvent.onModelImported, onModelImported)
    }
  }, [selected, completeSetup])

  useEffect(() => {
    if (quickStartQueued && selected && isSelectionReady) {
      setQuickStartQueued(false)
      startDownload(selected)
    }
  }, [quickStartQueued, selected, isSelectionReady, startDownload])

  // The model step reports the download the user starts here, so it is derived
  // from download state rather than from a readiness probe.
  // Named dependencies come from the same warning the standalone dialog would
  // have raised; the advice is rendered inline here instead.
  const dependencyWarning = warnings.find(
    (warning) => (warning.missingLibraries?.length ?? 0) > 0
  )
  const missingLibraries = dependencyWarning?.missingLibraries ?? []
  const dependencyBackend = dependencyWarning?.backend ?? ''

  const modelStep = useMemo<WizardStep>(() => {
    const model = selected?.displayName ?? ''
    const step = (
      status: SetupStageState['status'],
      messageKey: string,
      values?: Record<string, string | number>
    ): WizardStep => ({
      id: 'model',
      labelKey: 'setup:stageModel',
      status,
      messageKey,
      values,
    })

    if (isDownloaded) return step('ok', 'checkModelReady', { model })
    if (isDownloading) return step('running', 'checkModelDownloading', { model })
    if (!selected) return step('running', 'checkModelResolving')
    return step('pending', 'checkModelWaiting', {
      model,
      size: selected.fileSize || '',
    })
  }, [selected, isDownloaded, isDownloading])

  const pages = useMemo<WizardStep[]>(() => [modelStep], [modelStep])

  const isPageSettled = useCallback(
    () => Boolean(isDownloaded),
    [isDownloaded]
  )

  const currentIndex = isPageSettled() ? -1 : 0
  const currentPage = currentIndex === -1 ? undefined : pages[currentIndex]

  // A model already on disk (a repeat visit, or one fetched from the Hub) leaves
  // no import event to wait for.
  useEffect(() => {
    if (currentIndex === -1 && !hasNavigatedRef.current) void completeSetup()
  }, [currentIndex, completeSetup])

  // Handle error when quick start is queued but metadata fetch fails
  useEffect(() => {
    if (quickStartQueued && metadataFetchFailed) {
      setQuickStartQueued(false)
      setQuickStartInitiated(false)
      toast.error(
        t('setup:quickStartFailed', {
          defaultValue: 'Something went wrong. Please try again.',
        })
      )
    }
  }, [quickStartQueued, metadataFetchFailed, t])

  useEffect(() => {
    if (
      quickStartInitiated &&
      !quickStartQueued &&
      isDownloading &&
      !isDownloaded
    ) {
      setQuickStartInitiated(false)
    }
  }, [quickStartInitiated, quickStartQueued, isDownloading, isDownloaded])


  // Crampon : aucun choix (22/12/2026), le téléchargement part tout seul.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (autoStarted.current || isDownloaded || isDownloading) return
    if (!janNewModel) return
    autoStarted.current = true
    handleQuickStart()
  }, [janNewModel, isDownloaded, isDownloading, handleQuickStart])

  return (
    <div className="relative flex flex-col h-svh w-full overflow-hidden">
      <div className="flex flex-col h-svh w-full">
        <HeaderPage />

        <div className="flex h-[calc(100%-60px)] items-center justify-center px-6">
          <div
            className="w-full max-w-[420px] pointer-events-auto text-center"
            data-testid="setup-wizard"
            data-page={currentPage?.id ?? 'done'}
          >
            <img
              src="/images/crampon-logo.svg"
              alt=""
              className="mx-auto mb-4 size-16 rounded-2xl"
            />
            <h1 className="font-studio font-semibold text-2xl tracking-tight">
              {UI_TEXT.appName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {tagline('computer')}
            </p>

            <div className="mt-8" data-testid="setup-progress">
              <Progress value={isDownloaded ? 100 : downloadProgress * 100} />
              <p className="mt-2 text-sm text-muted-foreground">
                {UI_TEXT.gettingReady}
                {isDownloading && ` · ${Math.round(downloadProgress * 100)}%`}
              </p>
            </div>

            {missingLibraries.length > 0 && (
              <div className="mt-4 text-left" data-testid="setup-page-warning">
                <DependencyAdvice
                  backend={dependencyBackend}
                  missingLibraries={missingLibraries}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SetupScreen
