'use client'

import { useEffect, useRef, useState } from 'react'
import { Download, Share, Smartphone, X } from 'lucide-react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallAppButton({ variant = 'topbar' }: { variant?: 'topbar' | 'banner' }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isIos, setIsIos] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [iosHelpOpen, setIosHelpOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
    setIsStandalone(standalone)

    const ua = window.navigator.userAgent
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream
    setIsIos(iosDevice)

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined)
    }

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }
    const handleInstalled = () => {
      setIsStandalone(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (iosHelpOpen && !dialog.open) dialog.showModal()
    if (!iosHelpOpen && dialog.open) dialog.close()
  }, [iosHelpOpen])

  if (isStandalone) return null
  const canInstall = Boolean(deferredPrompt || isIos)
  if (!canInstall && variant === 'topbar') return null

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice.catch(() => null)
      if (choice?.outcome === 'accepted') setDeferredPrompt(null)
      return
    }
    setIosHelpOpen(true)
  }

  return (
    <>
      {variant === 'banner' ? (
        <button type="button" className="soft-button install-mobile-btn" onClick={triggerInstall}>
          <Smartphone size={15} aria-hidden="true" />
          Install on mobile
        </button>
      ) : (
        <button
          type="button"
          className="nav-link install-topbar-btn"
          onClick={triggerInstall}
          title="Install mobile or desktop app"
          aria-label="Install app"
        >
          <Download size={14} aria-hidden="true" />
          <span className="install-label">Install</span>
        </button>
      )}

      <dialog ref={dialogRef} className="confirm-dialog" onClose={() => setIosHelpOpen(false)} aria-labelledby="install-title">
        <div className="confirm-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="confirm-icon" style={{ background: 'color-mix(in srgb, var(--primary) 12%, var(--surface))', color: 'var(--primary)' }}>
              <Smartphone size={18} aria-hidden="true" />
            </span>
            <button type="button" className="icon-button" aria-label="Close" onClick={() => setIosHelpOpen(false)}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <h2 id="install-title" style={{ marginTop: 12 }}>Install Lecture to Notes</h2>
          {isIos ? (
            <ol className="install-steps">
              <li>
                Tap the <strong>Share</strong> icon (<Share size={13} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" />) in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> to launch Lecture to Notes as a full-screen mobile app.
              </li>
            </ol>
          ) : (
            <ol className="install-steps">
              <li>Open your mobile browser menu (<strong>⋮</strong> in Chrome or Edge).</li>
              <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
              <li>Confirm <strong>Install</strong> to add Lecture to Notes to your home screen.</li>
            </ol>
          )}
          <div className="confirm-actions">
            <button type="button" className="soft-button primary-button" onClick={() => setIosHelpOpen(false)}>
              Got it
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
