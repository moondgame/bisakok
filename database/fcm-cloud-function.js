/**
 * BisaKok — Firebase Cloud Function untuk Background Push Notification (FCM)
 * Kirim otomatis ke semua perangkat Admin setiap ada dokumen baru di koleksi `bookings`.
 *
 * Cara deploy (memerlukan Firebase CLI & paket Blaze):
 *   1. npm install -g firebase-tools
 *   2. firebase login && firebase init functions
 *   3. Salin kode ini ke functions/index.js
 *   4. firebase deploy --only functions
 */

const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const admin = require('firebase-admin');

admin.initializeApp();

exports.notifyAdminOnNewBooking = onDocumentCreated(
  { document: 'bookings/{bookingId}', region: 'asia-southeast1' },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const booking = snap.data();

    const tokensSnap = await admin.firestore().collection('admin_tokens').get();
    const tokens = [];
    tokensSnap.forEach((doc) => {
      const t = doc.data() && doc.data().token;
      if (t) tokens.push(t);
    });
    if (!tokens.length) return;

    const customerName = (booking.customer && booking.customer.name) || 'Pelanggan';
    const items = Array.isArray(booking.items) ? booking.items.map((i) => i.name).join(', ') : 'Layanan';
    const date = (booking.schedule && booking.schedule.date) || '-';
    const time = (booking.schedule && booking.schedule.time_slot) || '-';
    const total = Number(booking.pricing && booking.pricing.total_amount) || 0;
    const totalTxt = 'Rp' + Math.round(total).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    const message = {
      tokens,
      notification: {
        title: `Pesanan Baru: ${customerName}`,
        body: `${items} · ${date} jam ${time} · ${totalTxt}`
      },
      webpush: {
        fcmOptions: {
          link: 'https://moondgame.github.io/bisakok/admin.html'
        }
      }
    };

    const res = await admin.messaging().sendEachForMulticast(message);
    // Hapus token yang sudah tidak valid
    const invalidDocs = [];
    res.responses.forEach((r, idx) => {
      if (!r.success && r.error && (
        r.error.code === 'messaging/invalid-registration-token' ||
        r.error.code === 'messaging/registration-token-not-registered'
      )) {
        const badToken = tokens[idx];
        const key = badToken.slice(-24).replace(/[^a-zA-Z0-9_-]/g, '');
        invalidDocs.push(admin.firestore().collection('admin_tokens').doc(key).delete());
      }
    });
    await Promise.all(invalidDocs);
  }
);
