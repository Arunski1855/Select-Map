import { useState, useEffect, useCallback } from 'react'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)))
}

export function usePushNotifications(user) {
  const [permission, setPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  )
  const [subscription, setSubscription] = useState(null)
  const [swReady, setSwReady] = useState(false)
  const [isSubscribing, setIsSubscribing] = useState(false)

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

  const subscribe = useCallback(async () => {
    if (!swReady || !user?.email || !VAPID_PUBLIC_KEY) return null
    setIsSubscribing(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
      setSubscription(sub)
      setPermission('granted')

      // Send subscription to our API to persist it
      const token = await user.getIdToken()
      await fetch('/api/save-push-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      })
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
    if (Notification.permission === 'granted') {
      await subscribe()
      return 'granted'
    }
    const result = await Notification.requestPermission()
    setPermission(result)
    if (result === 'granted') await subscribe()
    return result
  }, [subscribe])

  return {
    permission,
    subscription,
    swReady,
    isSubscribing,
    isSupported: 'serviceWorker' in navigator && 'PushManager' in window,
    requestAndSubscribe,
  }
}
