/* ADI SEL3CT Map – Push Notification Service Worker */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'ADI SEL3CT', body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'ADI SEL3CT MAP'
  const options = {
    body: data.body || 'You have a new notification.',
    icon: '/logos/adidas-logo.png',
    badge: '/logos/adidas-logo.png',
    tag: data.tag || 'sel3ct-notif',
    data: { url: data.url || 'https://www.adisel3ct.com' },
    vibrate: [100, 50, 100],
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || 'https://www.adisel3ct.com'
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith('https://www.adisel3ct.com') && 'focus' in client) {
          return client.focus()
        }
      }
      if (clients.openWindow) return clients.openWindow(url)
    })
  )
})
