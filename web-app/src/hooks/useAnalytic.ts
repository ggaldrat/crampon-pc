import { localStorageKey } from '@/constants/localStorage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { backendStorage } from '@/lib/backendStorage'

export const useAnalytic = () => {
  const { productAnalyticPrompt, setProductAnalyticPrompt } =
    useProductAnalyticPrompt()
  const { productAnalytic, setProductAnalytic } = useProductAnalytic()

  const updateAnalytic = ({
    productAnalyticPrompt,
    productAnalytic,
  }: {
    productAnalyticPrompt: boolean
    productAnalytic: boolean
  }) => {
    setProductAnalyticPrompt(productAnalyticPrompt)
    setProductAnalytic(productAnalytic)
  }

  return {
    // Crampon : jamais de question de consentement, rien n'est mesuré.
    productAnalyticPrompt: false && productAnalyticPrompt,
    setProductAnalyticPrompt,
    productAnalytic,
    setProductAnalytic,
    updateAnalytic,
  }
}

export type ProductAnalyticPromptState = {
  productAnalyticPrompt: boolean
  setProductAnalyticPrompt: (value: boolean) => void
}

export const useProductAnalyticPrompt = create<ProductAnalyticPromptState>()(
  persist(
    (set) => {
      const initialState = {
        // Crampon : aucune mesure d'audience, donc rien à demander.
        productAnalyticPrompt: false,
        setProductAnalyticPrompt: async (value: boolean) => {
          set(() => ({ productAnalyticPrompt: value }))
        },
      }

      return initialState
    },
    {
      name: localStorageKey.productAnalyticPrompt,
      storage: createJSONStorage(() => backendStorage),
      skipHydration: true,
    }
  )
)

export type ProductAnalyticState = {
  productAnalytic: boolean
  setProductAnalytic: (value: boolean) => void
}

export const useProductAnalytic = create<ProductAnalyticState>()(
  persist(
    (set) => {
      const initialState = {
        productAnalytic: false,
        setProductAnalytic: async (value: boolean) => {
          set(() => ({ productAnalytic: value }))
        },
      }

      return initialState
    },
    {
      name: localStorageKey.productAnalytic,
      storage: createJSONStorage(() => backendStorage),
      skipHydration: true,
    }
  )
)
