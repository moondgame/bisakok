'use strict';
// Anti-clickjacking frame protection
try {
  if (window.top !== window.self) { window.top.location = window.self.location; }
} catch (e) {
  document.documentElement.style.display = 'none';
}

function refreshIcons() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
}
function getAllReviews() {
  var custom = lsGet('bk_reviews', []);
  return DEF_REVIEWS.concat(Array.isArray(custom) ? custom : []);
}

      /* ════ SAFE STORAGE & HELPERS ════ */
      function lsGet(k, fb) { try { var r = localStorage.getItem(k); return r === null ? fb : JSON.parse(r); } catch (e) { return fb; } }
      function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
      function lsGetStr(k, fb) { try { var r = localStorage.getItem(k); return r !== null ? r : fb; } catch (e) { return fb; } }
      function lsSetStr(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

      function esc(s) {
        return String(s == null ? '' : s)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      }
      function rupiah(n) {
        return 'Rp' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      }
      function copyText(text, msg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { showToast(msg || 'Tersalin!'); }).catch(function () { fallbackCopy(text, msg); });
        } else { fallbackCopy(text, msg); }
      }
      function fallbackCopy(text, msg) {
        try {
          var ta = document.createElement('textarea');
          ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
          showToast(msg || 'Tersalin!');
        } catch (e) { showToast('Salin manual: ' + text); }
      }
      var toastTimer = null;
      function showToast(msg, type) {
        var t = document.getElementById('toast');
        t.textContent = msg;
        t.style.backgroundColor = type === 'err' ? '#DC2626' : (type === 'ok' ? '#059669' : '#0F172A');
        t.classList.remove('opacity-0'); t.classList.add('opacity-100');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.remove('opacity-100'); t.classList.add('opacity-0'); }, 2600);
      }

      /* ════ CLEAN NORMALIZED SCHEMA (Firestore / SQL ready) ════ */
      var CATEGORIES = [
        { id: 'all', name: 'Semua', sort_order: 0, is_active: true },
        { id: 'pendamping', name: 'Pendamping', sort_order: 1, is_active: true },
        { id: 'aktivitas', name: 'Aktivitas', sort_order: 2, is_active: true },
        { id: 'logistik', name: 'Antar & Titip', sort_order: 3, is_active: true },
        { id: 'custom', name: 'Custom', sort_order: 4, is_active: true }
      ];

      var SERVICES = [
        {
          id: 'pacar-sewaan', category_id: 'pendamping', name: 'Pacar Sewaan', slug: 'pacar-sewaan',
          short_description: 'Pendamping kencan, kondangan, acara keluarga, atau kebutuhan foto profesional.',
          price: 100000, duration_minutes: 120, badge: 'Paling Laris',
          icon: 'heart', image_url: 'assets/images/service-teman-jalan.webp',
          full_description: 'Layanan pendamping personal yang ramah, rapi, dan profesional untuk menemani kamu ke kondangan, acara keluarga, makan malam, atau sesi foto santai. Komunikasi sopan, penampilan rapi sesuai dresscode, dan selalu menjaga privasi serta kenyamananmu.', includes: ['Penampilan rapi & bisa request dresscode', 'Obrolan santai & tidak canggung', 'Bisa bantu dokumentasi foto/video singkat', 'Privasi & batas kenyamanan terjaga 100%'],
          order_count: 142, is_active: true
        },
        {
          id: 'teman-jalan', category_id: 'aktivitas', name: 'Teman Jalan', slug: 'teman-jalan',
          short_description: 'Eksplor pantai Lombok, mall, atau kafe favorit tanpa merasa canggung.',
          price: 75000, duration_minutes: 120, badge: 'Favorit',
          icon: 'compass', image_url: 'assets/images/hero-cafe.webp',
          full_description: 'Cocok buat kamu yang ingin menjelajahi pantai Lombok, mall, event, atau kafe favorit tanpa merasa sendirian. Fleksibel mengikuti itinerary kamu dan siap membantu mengabadikan momen terbaik sepanjang perjalanan.', includes: ['Teman eksplor wisata, mall, atau kafe', 'Fleksibel mengikuti rute & jadwal kamu', 'Bonus bantuan foto estetik dengan HP kamu', 'Bebas atur titik jemput di area layanan'],
          order_count: 128, is_active: true
        },
        {
          id: 'teman-makan', category_id: 'pendamping', name: 'Teman Makan', slug: 'teman-makan',
          short_description: 'Teman ngopi, brunch, atau kuliner malam dengan obrolan santai dan nyambung.',
          price: 50000, duration_minutes: 90, badge: '',
          icon: 'utensils', image_url: 'assets/images/service-teman-makan.webp',
          full_description: 'Mau coba kafe baru, brunch akhir pekan, atau kuliner malam tapi malas makan sendirian? BisaKok siap jadi teman makan yang seru, nyambung diajak ngobrol ringan, dan membuat waktu istirahatmu terasa lebih hidup.', includes: ['Teman ngopi, brunch, atau makan malam', 'Suasana obrolan ringan, asyik & nyaman', 'Bisa pilih lokasi di kafe/resto favoritmu', 'Biaya makan masing-masing (kecuali request)'],
          order_count: 94, is_active: true
        },
        {
          id: 'jemput-antar', category_id: 'logistik', name: 'Jemput & Antar', slug: 'jemput-antar',
          short_description: 'Antar-jemput pribadi tepat waktu ke bandara, kampus, kantor, atau acara.',
          price: 35000, duration_minutes: 60, badge: 'Cepat',
          icon: 'car', image_url: 'assets/images/service-jemput-antar.webp',
          full_description: 'Layanan antar-jemput pribadi tepat waktu untuk kebutuhan bandara, kampus, kantor, stasiun, atau lokasi acara. Dijamin tidak telat, komunikasi cepat lewat WhatsApp, dan rute aman.', includes: ['Penjemputan tepat waktu sesuai jam pesanan', 'Konfirmasi lokasi live via WhatsApp', 'Rute aman & kendaraan terawat', 'Tersedia untuk perjalanan dalam maupun luar kota'],
          order_count: 118, is_active: true
        },
        {
          id: 'teman-ngobrol', category_id: 'pendamping', name: 'Teman Ngobrol', slug: 'teman-ngobrol',
          short_description: 'Ruang aman untuk curhat, diskusi ide, atau sekadar teman bicara online/offline.',
          price: 40000, duration_minutes: 60, badge: '',
          icon: 'message-square-heart', image_url: 'assets/images/service-teman-ngobrol.webp',
          full_description: 'Butuh tempat cerita tanpa dihakimi, teman diskusi ide proyek, atau sekadar obrolan ringan? Tersedia secara tatap muka di kafe maupun online lewat chat/call dengan fokus menjaga kerahasiaan ceritamu.', includes: ['Pendengar aktif tanpa menghakimi', 'Bisa pilih mode online atau tatap muka', 'Kerahasiaan cerita dijamin penuh', 'Cocok untuk brainstorming ide atau curhat santai'],
          order_count: 86, is_active: true
        },
        {
          id: 'teman-main', category_id: 'aktivitas', name: 'Teman Main / Nongkrong', slug: 'teman-main',
          short_description: 'Partner mabar game, olahraga ringan, atau hangout akhir pekan bersama.',
          price: 60000, duration_minutes: 120, badge: '',
          icon: 'gamepad-2', image_url: 'assets/images/service-teman-main.webp',
          full_description: 'Cari partner mabar game, teman olahraga ringan, atau hangout seru di akhir pekan? Siap diajak bermain kompetitif maupun santai dengan energi positif.', includes: ['Partner mabar mobile/PC atau board game', 'Teman olahraga ringan, jalan pagi, atau badminton', 'Vibe santai, sportif & tidak toxic', 'Bisa request jadwal sore atau weekend'],
          order_count: 72, is_active: true
        },
        {
          id: 'titip-antar', category_id: 'logistik', name: 'Titip & Antar Barang', slug: 'titip-antar',
          short_description: 'Belanja titipan, kirim paket mendadak, atau ambil dokumen penting dalam kota.',
          price: 25000, duration_minutes: 45, badge: 'Hemat',
          icon: 'package', image_url: 'assets/images/service-titip-antar.webp',
          full_description: 'Tidak sempat keluar? Titipkan belanjaan, ambil dokumen penting, atau kirim paket mendadak dalam kota dengan update real-time lewat foto & WhatsApp sampai barang tiba dengan aman.', includes: ['Beli titipan makanan/barang sesuai daftar', 'Ambil & antar dokumen penting dengan aman', 'Update foto struk & barang sebelum diantar', 'Cepat & transparan tanpa biaya tersembunyi'],
          order_count: 109, is_active: true
        },
        {
          id: 'request-lainnya', category_id: 'custom', name: 'Request Lainnya', slug: 'request-lainnya',
          short_description: 'Kebutuhan khusus yang belum ada di daftar? Ceritakan detailnya, siap diatur.',
          price: 50000, duration_minutes: 60, badge: 'Fleksibel',
          icon: 'sparkles', image_url: 'assets/images/service-request-lainnya.webp',
          full_description: 'Punya kebutuhan unik yang belum tercantum di daftar layanan? Ceritakan detail kebutuhan, lokasi, dan durasinya — tim BisaKok akan bantu menyiapkan solusi yang paling pas untukmu.', includes: ['Jadwal & tugas bisa disesuaikan 100%', 'Estimasi harga transparan sebelum konfirmasi', 'Komunikasi langsung dengan admin via WA', 'Fleksibel untuk kebutuhan personal maupun event'],
          order_count: 64, is_active: true
        }
      ];

      var ADDONS = [
        { id: 'fast-response', name: 'Prioritas Respon & Berangkat Cepat', price: 20000 },
        { id: 'dokumentasi', name: 'Bantuan Dokumentasi Foto / Video HP', price: 25000 },
        { id: 'luar-kota', name: 'Transport Area Jauh / Luar Kota', price: 35000 }
      ];

      var DURATIONS = [
        { id: '1', label: '1 jam', mult: 0.7 },
        { id: '2', label: '2 jam (Standar)', mult: 1 },
        { id: '3', label: '3 jam', mult: 1.4 },
        { id: '4', label: '4 jam', mult: 1.8 },
        { id: '5', label: 'Setengah hari (±5 jam)', mult: 2.2 },
        { id: '10', label: 'Full day (±10 jam)', mult: 3.5 }
      ];

      var TIME_SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

      var DEFAULT_SERVICE_PRICES = {};
      SERVICES.forEach(function (s) { DEFAULT_SERVICE_PRICES[s.id] = s.price; });
      function getServicePrices() {
        return lsGet('bk_service_prices', {}) || {};
      }
      function saveServicePrices(map) {
        lsSet('bk_service_prices', map || {});
      }
      function applyServicePrices() {
        var custom = getServicePrices();
        SERVICES.forEach(function (s) {
          var val = Number(custom[s.id]);
          s.price = (val && val > 0) ? Math.round(val) : DEFAULT_SERVICE_PRICES[s.id];
        });
      }
      applyServicePrices();
      var DEFAULT_PROMOS = [
        { code: 'HEMAT10', discount_type: 'PERCENT', discount_value: 10, max_discount: 50000, min_order_amount: 40000, usage_limit: 200, used_count: 14, valid_until: new Date(Date.now() + 7 * 86400000).toISOString(), is_active: true },
        { code: 'BISAKOK15', discount_type: 'FIXED', discount_value: 15000, max_discount: 15000, min_order_amount: 50000, usage_limit: 100, used_count: 9, valid_until: new Date(Date.now() + 24 * 3600000).toISOString(), is_active: true },
        { code: 'DISKON20', discount_type: 'PERCENT', discount_value: 20, max_discount: 50000, min_order_amount: 100000, usage_limit: 50, used_count: 4, valid_until: new Date(Date.now() + 30 * 86400000).toISOString(), is_active: true }
      ];

      var ORDER_STATUSES = [
        { key: 'pending', label: 'Menunggu Konfirmasi', cls: 'bg-amber-50 text-amber-800 border-amber-200', step: 0 },
        { key: 'scheduled', label: 'Dijadwalkan', cls: 'bg-blue-50 text-blue-800 border-blue-200', step: 1 },
        { key: 'in_progress', label: 'Sedang Dikerjakan', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200', step: 2 },
        { key: 'done', label: 'Selesai', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', step: 3 },
        { key: 'cancelled', label: 'Dibatalkan', cls: 'bg-red-50 text-red-700 border-red-200', step: -1 }
      ];

      var DEF_REVIEWS = [
        { nama: 'Rina A.', layanan: 'Teman Jalan – Lombok', bintang: 5, teks: 'Awalnya ragu, tapi ternyata beneran profesional dan asik banget diajak jalan. Recommended!', def: true },
        { nama: 'Denny S.', layanan: 'Jemput & Antar', bintang: 5, teks: 'Respon cepat, harga deal dalam 5 menit, dan langsung siap tepat waktu.', def: true },
        { nama: 'Maya P.', layanan: 'Teman Makan', bintang: 5, teks: 'Orangnya ramah dan nyambung diajak ngobrol. Makan malam jadi jauh lebih seru.', def: true }
      ];

      var DEF_FAQS = [
        { q: 'Apakah harga yang tertera bisa dinegosiasikan?', a: 'Bisa. Harga di katalog adalah estimasi awal yang transparan. Setelah konfirmasi lewat WhatsApp, detail biaya tetap dapat disesuaikan dengan durasi dan kebutuhan kamu.' },
        { q: 'Bagaimana sistem ketersediaan jadwal mencegah double-booking?', a: 'Setiap tanggal memiliki kuota slot harian (schedule_slots). Saat pesanan dikonfirmasi, sistem langsung mengunci slot tersebut secara atomik (dan siap dihubungkan ke runTransaction Firestore atau TRANSACTION SQL).' },
        { q: 'Apakah bisa bayar DP atau Bayar di Tempat?', a: 'Bisa. Pembayaran saat ini mendukung QRIS (USAHA MOOND) dan DANA (0838-4337-0101) dengan pilihan Lunas (Full) atau DP 30%.' },
        { q: 'Bagaimana cara melacak pesanan yang sudah dibuat?', a: 'Buka menu "Cek Pesanan", masukkan ID Invoice (contoh: INV-20261219-XXXX) atau nomor WhatsApp pemesan untuk melihat progres secara langsung.' },
        { q: 'Apakah privasi data pemesan terjaga?', a: 'Dijamin aman. Nama, nomor WhatsApp, alamat, dan foto referensi hanya digunakan untuk koordinasi pesanan kamu.' }
      ];

      var SAMPLE_BOOKINGS = [
        {
          booking_id: 'INV-20261218-1042',
          customer: { name: 'Rina Amelia', whatsapp: '081234567890', email: '', address: 'Epicentrum Mall, Mataram', notes: 'Ketemu di lobby utama', reference_photo_url: '' },
          schedule: { date: '2026-12-20', time_slot: '14:00' },
          items: [{ id: 'teman-jalan', name: 'Teman Jalan', price: 75000 }],
          addons: [{ id: 'dokumentasi', name: 'Bantuan Dokumentasi Foto / Video HP', price: 25000 }],
          duration_label: '3 jam',
          pricing: { items_subtotal: 105000, transport_fee: 0, promo_code: 'HEMAT10', discount_amount: 10500, total_amount: 119500 },
          payment: { method: 'DANA / E-Wallet', type: 'FULL', amount_paid: 119500, status: 'PAID' },
          order_status: 'scheduled',
          status_history: [
            { status: 'pending', at: '2026-12-18 10:15' },
            { status: 'scheduled', at: '2026-12-18 10:22' }
          ],
          created_at: '2026-12-18T10:15:00'
        },
        {
          booking_id: 'INV-20261219-2088',
          customer: { name: 'Denny Saputra', whatsapp: '085298765432', email: '', address: 'Bandara Internasional Lombok', notes: 'Flight tiba 15:45', reference_photo_url: '' },
          schedule: { date: '2026-12-19', time_slot: '16:00' },
          items: [{ id: 'jemput-antar', name: 'Jemput & Antar', price: 35000 }],
          addons: [],
          duration_label: '1 jam',
          pricing: { items_subtotal: 35000, transport_fee: 0, promo_code: '', discount_amount: 0, total_amount: 35000 },
          payment: { method: 'DP / Bayar di Tempat', type: 'DP', amount_paid: 10500, status: 'UNPAID' },
          order_status: 'in_progress',
          status_history: [
            { status: 'pending', at: '2026-12-19 08:30' },
            { status: 'scheduled', at: '2026-12-19 08:36' },
            { status: 'in_progress', at: '2026-12-19 12:40' }
          ],
          created_at: '2026-12-19T08:30:00'
        }
      ];

      /* ════ STATE ════ */
      function getSettings() {
        var s = lsGet('bk_settings', {}) || {};
        return {
          brand: s.brand || 'BisaKok',
          wa: (s.wa || '6285924762408').replace(/\D/g, ''),
          dana: s.dana || '0838-4337-0101',
          danaName: s.danaName || 'BisaKok'
        };
      }
      var ALL_PAY_METHODS = [
        { id: 'QRIS', label: 'QRIS (USAHA MOOND)', short: 'QRIS', icon: 'qr-code' },
        { id: 'DANA', label: 'DANA (0838-4337-0101)', short: 'DANA', icon: 'wallet' },
        { id: 'COD', label: 'Bayar di Tempat', short: 'Bayar di Tempat', icon: 'hand-coins' },
        { id: 'LATER', label: 'Bayar Nanti', short: 'Bayar Nanti', icon: 'clock' }
      ];
      function getServicePayRules() {
        var r = lsGet('bk_service_pay_rules', null);
        if (r && typeof r === 'object') return r;
        var def = {};
        SERVICES.forEach(function (s) {
          def[s.id] = {
            methods: ['QRIS', 'DANA', 'COD', 'LATER'],
            require_dp: s.id === 'pacar-sewaan' || s.id === 'teman-jalan'
          };
        });
        return def;
      }
      function saveServicePayRules(rules) { lsSet('bk_service_pay_rules', rules); }
      function getAllowedForBooking(svcItems) {
        var rules = getServicePayRules();
        if (!svcItems || !svcItems.length) return { methods: ['QRIS', 'DANA', 'COD', 'LATER'], require_dp: false };
        var common = ['QRIS', 'DANA', 'COD', 'LATER'];
        var reqDp = false;
        svcItems.forEach(function (item) {
          var rule = rules[item.id] || { methods: ['QRIS', 'DANA', 'COD', 'LATER'], require_dp: false };
          common = common.filter(function (m) { return (rule.methods || []).indexOf(m) !== -1; });
          if (rule.require_dp) reqDp = true;
        });
        if (!common.length) common = ['QRIS', 'DANA'];
        return { methods: common, require_dp: reqDp };
      }
      function formatPromoRemaining(validUntil) {
        if (!validUntil) return 'Tanpa batas waktu';
        var diff = new Date(validUntil).getTime() - Date.now();
        if (diff <= 0) return 'Sudah kedaluwarsa';
        var hours = Math.floor(diff / 3600000);
        var mins = Math.floor((diff % 3600000) / 60000);
        if (hours < 24) return 'Berlaku ' + hours + ' jam ' + mins + ' menit lagi';
        var days = Math.ceil(diff / 86400000);
        return 'Berlaku ' + days + ' hari lagi';
      }
      function isPromoValid(p) {
        if (!p || !p.is_active) return false;
        if (p.valid_until && new Date(p.valid_until).getTime() <= Date.now()) return false;
        if (p.usage_limit && (p.used_count || 0) >= p.usage_limit) return false;
        return true;
      }
      function pruneOldBookings() {
        var cutoff = Date.now() - 30 * 86400000;
        var list = lsGet('bk_bookings', null);
        if (!Array.isArray(list)) return;
        var fresh = list.filter(function (b) {
          var ts = new Date(b.created_at || Date.now()).getTime();
          return isNaN(ts) || ts >= cutoff;
        });
        if (fresh.length !== list.length) lsSet('bk_bookings', fresh);
      }

      function getPromos() {
        var p = lsGet('bk_promos', null);
        if (!p) { lsSet('bk_promos', DEFAULT_PROMOS); return DEFAULT_PROMOS.slice(); }
        return p;
      }
      function getSlotsMap() {
        return lsGet('bk_schedule_slots', {}) || {};
      }
      function getSlot(dateStr) {
        var slots = getSlotsMap();
        var s = slots[dateStr];
        if (!s) return { date: dateStr, capacity: 4, booked: 0, blocked_hours: [], is_available: true };
        if (!Array.isArray(s.blocked_hours)) s.blocked_hours = [];
        return s;
      }
      function getBookings() {
        pruneOldBookings();
        var b = lsGet('bk_bookings', null);
        if (!b) { lsSet('bk_bookings', SAMPLE_BOOKINGS); return SAMPLE_BOOKINGS.slice(); }
        return b;
      }
      function saveBookings(list) { lsSet('bk_bookings', list); }

      function nowStamp() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + ' ' +
          String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      }
      function formatIndoDate(ds) {
        if (!ds) return '-';
        var o = new Date(ds + 'T00:00:00');
        var days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return days[o.getDay()] + ', ' + o.getDate() + ' ' + months[o.getMonth()] + ' ' + o.getFullYear();
      }
      function generateInvoiceId() {
        var d = new Date();
        var stamp = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
        return 'INV-' + stamp + '-' + Math.floor(1000 + Math.random() * 9000);
      }
      function statusMeta(key) {
        return ORDER_STATUSES.find(function (s) { return s.key === key; }) || ORDER_STATUSES[0];
      }


/* ════ NUMERIC-ONLY INPUT GUARD (Nomor Telepon / Angka) ════ */
document.addEventListener('input', function (e) {
  var el = e.target;
  if (!el || !el.hasAttribute || !el.hasAttribute('data-numeric-only')) return;
  var raw = el.value;
  var cleaned = raw.replace(/\D/g, '');
  if (raw !== cleaned) {
    el.value = cleaned;
    var hint = document.getElementById(el.id + '-hint');
    if (hint) {
      hint.classList.remove('hidden');
      clearTimeout(el._hintTimer);
      el._hintTimer = setTimeout(function () { hint.classList.add('hidden'); }, 2200);
    }
    showToast('Kolom ini hanya boleh berisi angka (0–9).', 'err');
  }
  if (el.id === 'bk-phone' && window._bkState) window._bkState.whatsapp = cleaned;
});

/* ════ DARK / LIGHT THEME TOGGLE ════ */
function updateThemeIcon() {
  var isDark = document.documentElement.classList.contains('dark');
  document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.setAttribute('aria-label', isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
    btn.setAttribute('title', isDark ? 'Mode Terang' : 'Mode Gelap');
    btn.innerHTML = '<i data-lucide="' + (isDark ? 'sun' : 'moon') + '" class="w-4 h-4"></i>';
  });
  refreshIcons();
}
function toggleTheme() {
  var isDark = document.documentElement.classList.toggle('dark');
  lsSetStr('bk_theme', isDark ? 'dark' : 'light');
  updateThemeIcon();
}
document.addEventListener('click', function (e) {
  if (e.target && e.target.closest && e.target.closest('[data-theme-toggle]')) {
    toggleTheme();
  }
});
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', updateThemeIcon);
} else {
  updateThemeIcon();
}
