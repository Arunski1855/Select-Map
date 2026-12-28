import { useState, useEffect, useCallback, useRef } from 'react'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)))
}

export function usePushNotifications(user) {
  const [permission, setPermission] = useState(() =>
    'Notification' in window ? window.Notification.permission : 'unsupported'
  )
  const [subscription, setSubscription] = useState(null)
  const [swReady, setSwReady] = useState(false)
  const [isSubscribing, setIsSubscribing] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const resyncedRef = useRef(false)

  // Register service worker
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      setSwReady(true)
      return reg.pushManager.getSubscription()
    }).then((sub) => {
      if (sub) setSubscription(sub)
    }).catch(() => {})
  }, [])

  // Re-save subscription to Firebase on init in case the previous save was lost.
  // Runs once when both the browser subscription and user are available.
  useEffect(() => {
    if (resyncedRef.current || !subscription || !user?.email) return
    resyncedRef.current = true
    user.getIdToken().then(token =>
      fetch('/api/save-push-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      })
    ).catch(() => {})
  }, [subscription, user])

  const subscribe = useCallback(async () => {
    if (!swReady || !user?.email || !VAPID_PUBLIC_KEY) return null
    setSaveError(null)
    setIsSubscribing(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
      setSubscription(sub)
      setPermission('granted')

      // Issue 8: handle save errors explicitly
      const token = await user.getIdToken()
      const r = await fetch('/api/save-push-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      })
      if (!r.ok) {
        const body = await r.json().catch(() => ({}))
        setSaveError(body.error || 'Failed to save subscription')
        return null
      }
      return sub
    } catch (err) {
      if (err?.name === 'NotAllowedError') setPermission('denied')
      return null
    } finally {
      setIsSubscribing(false)
    }
  }, [swReady, user])

  const requestAndSubscribe = useCallback(async () => {
    if (!('Notification' in window)) return 'unsupported'
    if (window.Notification.permission === 'granted') {
      const sub = await subscribe()
      return sub ? 'granted' : 'error'
    }
    const result = await window.Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') {
      const sub = await subscribe()
      return sub ? 'granted' : 'error'
    }
    return result
  }, [subscribe])

  return {
    permission,
    subscription,
    swReady,
    isSubscribing,
    saveError,
    // Issue 2: check PushManager availability separately from iOS install requirement
    isSupported: 'serviceWorker' in navigator && 'PushManager' in window,
    requestAndSubscribe,
  }
}
