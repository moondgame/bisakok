/* BisaKok — Live Firebase Configuration & Real-Time Firestore Helpers */
(function () {
  'use strict';

  var firebaseConfig = {
    apiKey: "AIzaSyDFfZHStv1GRdOpJrkJlm4V1NZxdzzosKw",
    authDomain: "bisakok-c56da.firebaseapp.com",
    databaseURL: "https://bisakok-c56da-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "bisakok-c56da",
    storageBucket: "bisakok-c56da.firebasestorage.app",
    messagingSenderId: "125453595476",
    appId: "1:125453595476:web:e1a284e3f9e8b2abb7cec1",
    measurementId: "G-CMV781EL16"
  };

  // Tempel Web Push VAPID Key dari Firebase Console -> Project Settings -> Cloud Messaging
  var DEFAULT_VAPID_KEY = "BDww_keIjZx1yE-JZ9-KAclJ48y8LZ_u68nnA7LnpRXwTBKwZJzbfIYIT7gx2HLDO755ZB0uwzoTfCXNNUpwsg8";

  var app = null;
  var db = null;
  var messaging = null;
  var ready = false;

  try {
    if (window.firebase && typeof window.firebase.initializeApp === 'function') {
      app = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(firebaseConfig);
      if (typeof window.firebase.firestore === 'function') {
        db = window.firebase.firestore();
        ready = true;
      }
      if (typeof window.firebase.messaging === 'function' && window.firebase.messaging.isSupported && window.firebase.messaging.isSupported()) {
        try { messaging = window.firebase.messaging(); } catch (e) { messaging = null; }
      }
    }
  } catch (e) {
    console.warn('[BisaKok Firebase] Init gagal, fallback ke localStorage:', e);
  }

  function getVapidKey() {
    try {
      var saved = localStorage.getItem('bk_fcm_vapid_key');
      if (saved && saved.trim()) return saved.trim();
    } catch (e) {}
    return (DEFAULT_VAPID_KEY && DEFAULT_VAPID_KEY !== 'ISI_VAPID_KEY_KAMU') ? DEFAULT_VAPID_KEY : '';
  }

  function setVapidKey(key) {
    try { localStorage.setItem('bk_fcm_vapid_key', String(key || '').trim()); } catch (e) {}
  }

  function saveBooking(booking) {
    if (!ready || !db || !booking || !booking.booking_id) return Promise.resolve(false);
    var date = booking.schedule && booking.schedule.date;
    var timeSlot = booking.schedule && booking.schedule.time_slot;
    var bRef = db.collection('bookings').doc(booking.booking_id);
    var expiresAt = window.firebase.firestore.Timestamp.fromDate(new Date(Date.now() + 30 * 86400 * 1000));
    var payload = Object.assign({}, booking, {
      created_at: booking.created_at || new Date().toISOString(),
      created_ts: window.firebase.firestore.FieldValue.serverTimestamp(),
      expires_at: expiresAt
    });

    if (!date) {
      return bRef.set(payload, { merge: true }).then(function () { return true; }).catch(function (err) {
        console.warn('[BisaKok Firebase] Gagal simpan booking:', err);
        return false;
      });
    }

    var sRef = db.collection('schedule_slots').doc(date);
    return db.runTransaction(function (tx) {
      return tx.get(sRef).then(function (snap) {
        var cur = snap.exists ? snap.data() : { date: date, capacity: 4, booked: 0, blocked_hours: [], is_available: true };
        var blocked = Array.isArray(cur.blocked_hours) ? cur.blocked_hours.slice() : [];
        if (timeSlot && blocked.indexOf(timeSlot) === -1) blocked.push(timeSlot);
        var nextBooked = (Number(cur.booked) || 0) + 1;
        var cap = typeof cur.capacity === 'number' ? cur.capacity : 4;
        tx.set(sRef, {
          date: date,
          capacity: cap,
          booked: nextBooked,
          blocked_hours: blocked,
          is_available: cap > 0 && nextBooked < cap
        }, { merge: true });
        tx.set(bRef, payload, { merge: true });
      });
    }).then(function () {
      return true;
    }).catch(function (err) {
      console.warn('[BisaKok Firebase] Gagal transaksi booking:', err);
      return false;
    });
  }

  function updateBookingPayment(bookingId, paymentObj) {
    if (!ready || !db || !bookingId) return Promise.resolve(false);
    return db.collection('bookings').doc(bookingId).set({ payment: paymentObj }, { merge: true })
      .then(function () { return true; })
      .catch(function (err) { console.warn('[BisaKok Firebase] Gagal update pembayaran:', err); return false; });
  }

  function updateBookingStatus(bookingId, status, history) {
    if (!ready || !db || !bookingId) return Promise.resolve(false);
    return db.collection('bookings').doc(bookingId).update({
      order_status: status,
      status_history: history || []
    }).then(function () { return true; }).catch(function (err) {
      console.warn('[BisaKok Firebase] Gagal update status:', err);
      return false;
    });
  }

  function deleteBooking(bookingId) {
    if (!ready || !db || !bookingId) return Promise.resolve(false);
    return db.collection('bookings').doc(bookingId).delete()
      .then(function () { return true; })
      .catch(function (err) { console.warn('[BisaKok Firebase] Gagal hapus booking:', err); return false; });
  }

  function listenBookings(onChange, onErr) {
    if (!ready || !db) return null;
    var isInitial = true;
    return db.collection('bookings').orderBy('created_at', 'desc').limit(200).onSnapshot(function (snap) {
      var list = [];
      snap.forEach(function (doc) {
        var d = doc.data();
        if (d) {
          d.booking_id = d.booking_id || doc.id;
          list.push(d);
        }
      });
      var added = [];
      if (!isInitial && typeof snap.docChanges === 'function') {
        snap.docChanges().forEach(function (ch) {
          if (ch.type === 'added') {
            var ad = ch.doc.data();
            if (ad) {
              ad.booking_id = ad.booking_id || ch.doc.id;
              added.push(ad);
            }
          }
        });
      }
      if (typeof onChange === 'function') onChange(list, added, isInitial);
      isInitial = false;
    }, function (err) {
      console.warn('[BisaKok Firebase] listenBookings error:', err);
      if (typeof onErr === 'function') onErr(err);
    });
  }

  function listenSlots(onChange, onErr) {
    if (!ready || !db) return null;
    return db.collection('schedule_slots').onSnapshot(function (snap) {
      var map = {};
      snap.forEach(function (doc) {
        var d = doc.data();
        if (d) {
          map[doc.id] = {
            date: doc.id,
            capacity: typeof d.capacity === 'number' ? d.capacity : 4,
            booked: Number(d.booked) || 0,
            blocked_hours: Array.isArray(d.blocked_hours) ? d.blocked_hours : [],
            is_available: d.is_available !== false && (typeof d.capacity === 'number' ? d.capacity : 4) > (Number(d.booked) || 0)
          };
        }
      });
      if (typeof onChange === 'function') onChange(map);
    }, function (err) {
      console.warn('[BisaKok Firebase] listenSlots error:', err);
      if (typeof onErr === 'function') onErr(err);
    });
  }

  function saveSlot(date, slotData) {
    if (!ready || !db || !date) return Promise.resolve(false);
    var blocked = Array.isArray(slotData.blocked_hours) ? slotData.blocked_hours : [];
    var cap = typeof slotData.capacity === 'number' ? slotData.capacity : 4;
    var booked = Number(slotData.booked) || 0;
    return db.collection('schedule_slots').doc(date).set({
      date: date,
      capacity: cap,
      booked: booked,
      blocked_hours: blocked,
      is_available: cap > 0 && booked < cap,
      updated_at: new Date().toISOString()
    }, { merge: true }).then(function () { return true; }).catch(function (err) {
      console.warn('[BisaKok Firebase] Gagal simpan slot:', err);
      return false;
    });
  }

  function saveAdminFcmToken(token) {
    if (!ready || !db || !token) return Promise.resolve(false);
    var key = token.slice(-24).replace(/[^a-zA-Z0-9_-]/g, '');
    return db.collection('admin_tokens').doc(key).set({
      token: token,
      ua: String(navigator.userAgent || '').slice(0, 140),
      updated_at: new Date().toISOString()
    }, { merge: true }).then(function () { return true; }).catch(function (err) {
      console.warn('[BisaKok Firebase] Gagal simpan token FCM:', err);
      return false;
    });
  }

  function enableFcmPush(onForegroundMsg) {
    if (!('Notification' in window)) {
      return Promise.resolve({ ok: false, reason: 'Browser ini tidak mendukung notifikasi.' });
    }
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') {
        return { ok: false, reason: 'Izin notifikasi ditolak di browser.' };
      }
      var vapid = getVapidKey();
      if (!messaging || !('serviceWorker' in navigator) || !vapid) {
        return { ok: true, mode: 'browser-only', reason: vapid ? 'Notifikasi browser aktif.' : 'Notifikasi browser aktif (isi VAPID Key di Pengaturan untuk FCM background push).' };
      }
      return navigator.serviceWorker.register('./firebase-messaging-sw.js').then(function (reg) {
        return messaging.getToken({ vapidKey: vapid, serviceWorkerRegistration: reg });
      }).then(function (token) {
        if (!token) return { ok: true, mode: 'browser-only', reason: 'Notifikasi browser aktif, token FCM belum tersedia.' };
        if (typeof onForegroundMsg === 'function' && messaging.onMessage) {
          messaging.onMessage(onForegroundMsg);
        }
        return saveAdminFcmToken(token).then(function () {
          return { ok: true, mode: 'fcm', token: token, reason: 'Push notification FCM aktif!' };
        });
      }).catch(function (err) {
        console.warn('[BisaKok FCM] Error:', err);
        return { ok: true, mode: 'browser-only', reason: 'Notifikasi browser aktif (FCM gagal: cek VAPID Key).' };
      });
    });
  }

  window.BK_FB = {
    config: firebaseConfig,
    ready: ready,
    db: db,
    saveBooking: saveBooking,
    updateBookingPayment: updateBookingPayment,
    updateBookingStatus: updateBookingStatus,
    deleteBooking: deleteBooking,
    listenBookings: listenBookings,
    listenSlots: listenSlots,
    saveSlot: saveSlot,
    getVapidKey: getVapidKey,
    setVapidKey: setVapidKey,
    enableFcmPush: enableFcmPush
  };
})();
