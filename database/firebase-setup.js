// BisaKok — Firebase Firestore Setup (Transaksi Atomik + Auto-Hapus TTL 30 Hari)
// Catatan: Di Firebase Console -> Firestore -> TTL policies, aktifkan TTL pada koleksi "bookings" field "expires_at"

import { initializeApp } from "firebase/app";
import { getFirestore, doc, runTransaction, serverTimestamp, Timestamp } from "firebase/firestore";

const firebaseConfig = {
 apiKey: "AIzaSyDFfZHStv1GRdOpJrkJlm4V1NZxdzzosKw",
  authDomain: "bisakok-c56da.firebaseapp.com",
  databaseURL: "https://bisakok-c56da-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "bisakok-c56da",
  storageBucket: "bisakok-c56da.firebasestorage.app",
  messagingSenderId: "125453595476",
  appId: "1:125453595476:web:e1a284e3f9e8b2abb7cec1",
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export async function createBookingAtomic(bookingData) {
  const slotRef = doc(db, "schedule_slots", bookingData.schedule.date);
  const bookingRef = doc(db, "bookings", bookingData.booking_id);
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 30 * 86400 * 1000)); // 30 hari

  await runTransaction(db, async (tx) => {
    const slotSnap = await tx.get(slotRef);
    const slot = slotSnap.exists()
      ? slotSnap.data()
      : { capacity: 4, booked: 0, is_available: true };

    if (!slot.is_available || slot.booked >= slot.capacity) {
      throw new Error("Slot pada tanggal ini baru saja penuh.");
    }

    const nextBooked = slot.booked + 1;
    tx.set(slotRef, {
      capacity: slot.capacity,
      booked: nextBooked,
      is_available: nextBooked < slot.capacity
    }, { merge: true });

    tx.set(bookingRef, {
      ...bookingData,
      order_status: "pending",
      status_history: [{ status: "pending", at: new Date().toISOString() }],
      created_at: serverTimestamp(),
      expires_at: expiresAt // otomatis terhapus setelah 30 hari oleh Firestore TTL
    });
  });
}
