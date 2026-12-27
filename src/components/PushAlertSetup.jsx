import React, { useState } from 'react'
import { usePushNotifications } from '../hooks/usePushNotifications'
import './PushAlertSetup.css'

function isIOS() {
  return /iP(hone|od|ad)/.test(navigator.userAgent)
}

function isInStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export default function PushAlertSetup({ user, onClose }) {
  const { permission, subscription, swReady, isSubscribing, isSupported, saveError, requestAndSubscribe } = usePushNotifications(user)
  const [step, setStep] = useState('idle') // idle | iosguide | done | denied | error | unsupported

  const ios = isIOS()
  const standalone = isInStandaloneMode()
  // Issue 2: check iOS Home Screen requirement first, before PushManager availability
  // On iPhone Safari in a browser tab, PushManager is undefined — show install guide, not "unsupported"
  const needsInstall = ios && !standalone

  const handleEnable = async () => {
    // Issue 2: needsInstall check comes first regardless of isSupported
    if (needsInstall) { setStep('iosguide'); return }
    if (!isSupported) { setStep('unsupported'); return }
    const result = await requestAndSubscribe()
    if (result === 'granted') setStep('done')
    else if (result === 'denied') setStep('denied')
    else if (result === 'error') setStep('error')
  }

  const isEnabled = permission === 'granted' && subscription && !saveError

  return (
    <div className="pash-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pash-panel">
        <div className="pash-bar" />
        <div className="pash-eyebrow">ADI SEL3CT MAP</div>
        <div className="pash-hed">PHONE ALERTS</div>
        <button className="pash-close" onClick={onClose} aria-label="Close">×</button>

        {step === 'iosguide' ? (
          <IOSGuide onDone={() => setStep('idle')} />
        ) : step === 'done' || (isEnabled && step === 'idle') ? (
          <div className="pash-state pash-state--on">
            <span className="pash-state-dot pash-state-dot--on" />
            <span>ALERTS ACTIVE — you&apos;ll get a lock-screen ping when tagged</span>
          </div>
        ) : step === 'denied' ? (
          <div className="pash-state pash-state--off">
            <span className="pash-state-dot pash-state-dot--off" />
            <span>BLOCKED — open your browser settings and allow notifications for this site, then try again</span>
          </div>
        ) : step === 'error' || saveError ? (
          <div className="pash-state pash-state--off">
            <span className="pash-state-dot pash-state-dot--off" />
            <span>Couldn&apos;t save your subscription. {saveError || 'Check your connection and try again.'}</span>
            <button className="pash-retry" onClick={() => { setStep('idle') }}>Try again</button>
          </div>
        ) : step === 'unsupported' ? (
          <div className="pash-state pash-state--off">
            <span className="pash-state-dot pash-state-dot--off" />
            <span>Not supported in this browser. Try Chrome or Safari on iOS 16.4+ from the Home Screen.</span>
          </div>
        ) : (
          <div className="pash-body">
            <p className="pash-desc">
              Get a lock-screen notification the moment you&apos;re tagged on an action item — no email lag, no inbox check needed.
            </p>
            {needsInstall && (
              <div className="pash-ios-hint">
                <span className="pash-ios-icon">⚠</span>
                <span>iPhone requires the app on your Home Screen first.</span>
              </div>
            )}
            <button
              className="pash-btn-enable"
              onClick={handleEnable}
              disabled={isSubscribing || (!needsInstall && !swReady)}
            >
              {isSubscribing ? 'ENABLING…' : needsInstall ? 'SET UP FOR IPHONE →' : 'ENABLE ALERTS →'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function IOSGuide({ onDone }) {
  return (
    <div className="pash-ios-guide">
      <p className="pash-ios-title">ADD TO HOME SCREEN</p>
      <ol className="pash-ios-steps">
        <li>
          <span className="pash-step-num">1</span>
          <span>Open <strong>www.adisel3ct.com</strong> in Safari on your iPhone</span>
        </li>
        <li>
          <span className="pash-step-num">2</span>
          <span>Tap the <strong>Share</strong> button <span className="pash-share-icon">⬆</span> at the bottom</span>
        </li>
        <li>
          <span className="pash-step-num">3</span>
          <span>Scroll down and tap <strong>Add to Home Screen</strong></span>
        </li>
        <li>
          <span className="pash-step-num">4</span>
          <span>Tap <strong>Add</strong> in the top right</span>
        </li>
        <li>
          <span className="pash-step-num">5</span>
          <span>Open the app from your Home Screen, then come back here and tap <strong>Enable Alerts</strong></span>
        </li>
      </ol>
      <button className="pash-btn-enable" onClick={onDone}>
        I&apos;VE ADDED IT → ENABLE ALERTS
      </button>
    </div>
  )
}
