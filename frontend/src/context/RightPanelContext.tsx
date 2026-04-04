import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useLocalStorageState } from '@/hooks/useLocalStorageState'

export type RightPanelSlot = {
  title: ReactNode
  children: ReactNode
} | null

type RightPanelContextValue = {
  slot: RightPanelSlot
  setSlot: (slot: RightPanelSlot) => void
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

const RightPanelContext = createContext<RightPanelContextValue | null>(null)

export function RightPanelProvider({ children }: { children: ReactNode }) {
  const [slot, setSlotState] = useState<RightPanelSlot>(null)
  const [open, setOpen] = useLocalStorageState('tl-right-panel-open', true)

  const setSlot = useCallback((next: RightPanelSlot) => {
    setSlotState(next)
  }, [])

  const toggle = useCallback(() => {
    setOpen((o) => !o)
  }, [setOpen])

  const value = useMemo(
    () => ({
      slot,
      setSlot,
      open,
      setOpen,
      toggle,
    }),
    [slot, setSlot, open, setOpen, toggle],
  )

  return <RightPanelContext.Provider value={value}>{children}</RightPanelContext.Provider>
}

export function useRightPanel(): RightPanelContextValue {
  const ctx = useContext(RightPanelContext)
  if (!ctx) {
    throw new Error('useRightPanel must be used within RightPanelProvider')
  }
  return ctx
}
