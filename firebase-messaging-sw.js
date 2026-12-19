/* BisaKok — Firebase Cloud Messaging Service Worker (Background Push Notification) */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDFfZHStv1GRdOpJrkJlm4V1NZxdzzosKw",
  authDomain: "bisakok-c56da.firebaseapp.com",
  databaseURL: "https://bisakok-c56da-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "bisakok-c56da",
  storageBucket: "bisakok-c56da.firebasestorage.app",
  messagingSenderId: "125453595476",
  appId: "1:125453595476:web:e1a284e3f9e8b2abb7cec1",
  measurementId: "G-CMV781EL16"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage(function (payload) {
  const title = (payload.notification && payload.notification.title) || 'Pesanan Baru — BisaKok';
  const body = (payload.notification && payload.notification.body) || 'Ada pelanggan baru memesan layanan di BisaKok.';
  const options = {
    body: body,
    icon: './assets/images/logo-bisakok.png',
    badge: './assets/images/favicon.png',
    data: { url: './admin.html' }
  };
  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './admin.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (const client of list) {
        if (client.url.includes('admin.html') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
