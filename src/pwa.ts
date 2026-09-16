import { useEffect, useState } from 'react'
import { dismissInstallPrompt, isInstallPromptDismissed } from './storage'

/** The event Chrome/Edge/Android fire when the app is installable but hasn't been installed yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone(): boolean {
  if (window.matchMedia('(display-mode: standalone)').matches) return true
  // iOS Safari's own flag; not in the standard lib.dom types.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent
  const isIos = /iphone|ipad|ipod/i.test(ua)
  const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua)
  return isIos && isSafari
}

export interface InstallState {
  /** Chrome/Edge/Android: a native prompt is ready to show. */
  canInstall: boolean
  /** iOS Safari never fires beforeinstallprompt; show the manual "Add to Home Screen" hint instead. */
  showIosHint: boolean
  /** Already running as an installed app, or the user dismissed the card. */
  hidden: boolean
  install: () => Promise<void>
  dismiss: () => void
}

/**
 * Tracks whether Rally can be installed and exposes a way to trigger the native prompt.
 * Home.tsx uses this to show an install card that adapts to the platform.
 */
export function useInstallPrompt(): InstallState {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(isInstallPromptDismissed)
  const [standalone, setStandalone] = useState(isStandalone)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferred(null)
      setStandalone(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = async () => {
    if (!deferred) return
    await deferred.prompt()
    await deferred.userChoice
    setDeferred(null)
  }

  const dismiss = () => {
    dismissInstallPrompt()
    setDismissed(true)
  }

  return {
    canInstall: deferred !== null,
    showIosHint: deferred === null && isIosSafari(),
    hidden: standalone || dismissed,
    install,
    dismiss,
  }
}
