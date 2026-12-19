(function () {
      'use strict';
      // Anti-clickjacking frame protection
      try {
        if (window.top !== window.self) {
          window.top.location = window.self.location;
        }
      } catch (e) {
        document.documentElement.style.display = 'none';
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
          order_count: 142, is_active: true
        },
        {
          id: 'teman-jalan', category_id: 'aktivitas', name: 'Teman Jalan', slug: 'teman-jalan',
          short_description: 'Eksplor pantai Lombok, mall, atau kafe favorit tanpa merasa canggung.',
          price: 75000, duration_minutes: 120, badge: 'Favorit',
          icon: 'compass', image_url: 'assets/images/hero-cafe.webp',
          order_count: 128, is_active: true
        },
        {
          id: 'teman-makan', category_id: 'pendamping', name: 'Teman Makan', slug: 'teman-makan',
          short_description: 'Teman ngopi, brunch, atau kuliner malam dengan obrolan santai dan nyambung.',
          price: 50000, duration_minutes: 90, badge: '',
          icon: 'utensils', image_url: 'assets/images/service-teman-makan.webp',
          order_count: 94, is_active: true
        },
        {
          id: 'jemput-antar', category_id: 'logistik', name: 'Jemput & Antar', slug: 'jemput-antar',
          short_description: 'Antar-jemput pribadi tepat waktu ke bandara, kampus, kantor, atau acara.',
          price: 35000, duration_minutes: 60, badge: 'Cepat',
          icon: 'car', image_url: 'assets/images/service-jemput-antar.webp',
          order_count: 118, is_active: true
        },
        {
          id: 'teman-ngobrol', category_id: 'pendamping', name: 'Teman Ngobrol', slug: 'teman-ngobrol',
          short_description: 'Ruang aman untuk curhat, diskusi ide, atau sekadar teman bicara online/offline.',
          price: 40000, duration_minutes: 60, badge: '',
          icon: 'message-square-heart', image_url: 'assets/images/service-teman-ngobrol.webp',
          order_count: 86, is_active: true
        },
        {
          id: 'teman-main', category_id: 'aktivitas', name: 'Teman Main / Nongkrong', slug: 'teman-main',
          short_description: 'Partner mabar game, olahraga ringan, atau hangout akhir pekan bersama.',
          price: 60000, duration_minutes: 120, badge: '',
          icon: 'gamepad-2', image_url: 'assets/images/service-teman-main.webp',
          order_count: 72, is_active: true
        },
        {
          id: 'titip-antar', category_id: 'logistik', name: 'Titip & Antar Barang', slug: 'titip-antar',
          short_description: 'Belanja titipan, kirim paket mendadak, atau ambil dokumen penting dalam kota.',
          price: 25000, duration_minutes: 45, badge: 'Hemat',
          icon: 'package', image_url: 'assets/images/service-titip-antar.webp',
          order_count: 109, is_active: true
        },
        {
          id: 'request-lainnya', category_id: 'custom', name: 'Request Lainnya', slug: 'request-lainnya',
          short_description: 'Kebutuhan khusus yang belum ada di daftar? Ceritakan detailnya, siap diatur.',
          price: 50000, duration_minutes: 60, badge: 'Fleksibel',
          icon: 'sparkles', image_url: 'assets/images/service-request-lainnya.webp',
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

      var lenis = null;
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
      function lockPageScroll() {
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
        if (lenis && typeof lenis.stop === 'function') lenis.stop();
      }
      function unlockPageScroll() {
        var b = document.getElementById('booking-modal');
        var t = document.getElementById('tracking-modal');
        var a = document.getElementById('admin-modal');
        var anyOpen = (b && !b.classList.contains('hidden')) ||
                      (t && !t.classList.contains('hidden')) ||
                      (a && !a.classList.contains('hidden'));
        if (!anyOpen) {
          document.body.style.overflow = '';
          document.documentElement.style.overflow = '';
          document.documentElement.classList.remove('lenis-stopped');
          if (lenis && typeof lenis.start === 'function') lenis.start();
        }
      }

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
      var state = {
        search: '', category: 'all', sort: 'popular',
        selectedIds: {}, selectedAddons: {},
        durationId: '2', date: '', time: '',
        address: '', notes: '', refPhotoName: '',
        proofFileName: '',
        name: '', whatsapp: '', email: '',
        promoInput: '', appliedPromo: '',
        paymentMethod: 'QRIS',
        paymentType: 'FULL', // FULL | DP
        step: 1,
        calYear: new Date().getFullYear(), calMonth: new Date().getMonth(),
        lastBooking: null,
        rvStar: 0,
        adminLoggedIn: false, adminTab: 'bookings'
      };

      /* ════ DATA ACCESSORS ════ */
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
        if (!s) return { date: dateStr, capacity: 4, booked: 0, is_available: true };
        return s;
      }
      function getBookings() {
        pruneOldBookings();
        var b = lsGet('bk_bookings', null);
        if (!b) { lsSet('bk_bookings', SAMPLE_BOOKINGS); return SAMPLE_BOOKINGS.slice(); }
        return b;
      }
      function saveBookings(list) { lsSet('bk_bookings', list); }

      function getSelectedServices() {
        return SERVICES.filter(function (s) { return !!state.selectedIds[s.id]; });
      }
      function calcPricing() {
        var svcs = getSelectedServices();
        var dur = DURATIONS.find(function (d) { return d.id === state.durationId; }) || DURATIONS[1];
        var base = svcs.reduce(function (a, s) { return a + s.price; }, 0);
        var itemsSubtotal = Math.round((base * dur.mult) / 1000) * 1000;
        var addonList = ADDONS.filter(function (a) { return !!state.selectedAddons[a.id]; });
        var transportFee = state.selectedAddons['luar-kota'] ? 35000 : 0;
        var otherAddon = addonList.reduce(function (a, x) { return x.id === 'luar-kota' ? a : a + x.price; }, 0);
        var gross = itemsSubtotal + otherAddon + transportFee;
        var discount = 0;
        if (state.appliedPromo) {
          var p = getPromos().find(function (x) { return x.code === state.appliedPromo && isPromoValid(x); });
          if (p && gross >= (p.min_order_amount || 0)) {
            if (p.discount_type === 'PERCENT') {
              discount = Math.min(Math.round((gross * p.discount_value) / 100), p.max_discount || Infinity);
            } else {
              discount = Math.min(p.discount_value, gross);
            }
          }
        }
        var total = Math.max(0, gross - discount);
        var dpAmount = Math.round((total * 0.3) / 1000) * 1000;
        return {
          svcs: svcs, dur: dur, addonList: addonList,
          items_subtotal: itemsSubtotal, addon_other: otherAddon,
          transport_fee: transportFee, discount_amount: discount,
          total_amount: total, dp_amount: dpAmount
        };
      }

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

      /* ════ APPLY CONFIG ════ */
      function applySiteConfig() {
        var cfg = getSettings();
        var st = lsGetStr('bk_status', 'available');
        var msgs = lsGet('bk_status_msg', {}) || {};
        var feats = lsGet('bk_feats', { rv: true, mt: false }) || {};
        var isAv = st === 'available';

        var brandEl = document.getElementById('header-brand');
        if (brandEl) brandEl.innerHTML = cfg.brand.toLowerCase() === 'bisakok' ? 'Bisa<span class="text-accent">Kok</span>' : esc(cfg.brand);
        document.getElementById('footer-dana-inline').textContent = cfg.dana;
        var waUrl = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent('Halo Admin ' + cfg.brand + '! Saya mau tanya jadwal & layanan.');
        document.getElementById('cta-wa-btn').href = waUrl;
        document.getElementById('bottom-wa-link').href = waUrl;
        document.getElementById('mt-wa-link').href = waUrl;

        document.getElementById('nav-status-dot').className = 'w-1.5 h-1.5 rounded-full ' + (isAv ? 'bg-emerald-500 pulse-dot' : 'bg-red-500');
        document.getElementById('nav-status-txt').className = 'text-[11px] font-semibold ' + (isAv ? 'text-emerald-700' : 'text-red-600');
        document.getElementById('nav-status-txt').textContent = isAv ? 'Tersedia hari ini' : 'Sedang sibuk';

        document.getElementById('hero-status-pill').className = 'inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-5 border ' + (isAv ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80' : 'bg-red-50 text-red-700 border-red-200');
        document.getElementById('hero-status-dot').className = 'w-2 h-2 rounded-full ' + (isAv ? 'bg-emerald-500 pulse-dot' : 'bg-red-500');
        document.getElementById('hero-status-label').textContent = isAv ? (msgs.available || 'Tersedia — Siap Menerima Pesanan') : (msgs.busy || 'Sedang Sibuk — Hubungi untuk jadwal');

        var ann = lsGet('bk_ann', null);
        var annBar = document.getElementById('ann-bar');
        if (ann && ann.active && ann.text) {
          annBar.classList.remove('hidden');
          document.getElementById('ann-text').textContent = ann.text;
        } else { annBar.classList.add('hidden'); }

        var promo = lsGet('bk_promo', null);
        var pBar = document.getElementById('promo-bar');
        if (promo && promo.active && promo.text) {
          pBar.classList.remove('hidden');
          pBar.style.backgroundColor = '#C9440D';
          pBar.innerHTML = '<div><div class="font-bold text-sm">' + esc(promo.text) + '</div>' + (promo.sub ? '<div class="text-xs text-white/85">' + esc(promo.sub) + '</div>' : '') + '</div>';
        } else { pBar.classList.add('hidden'); }

        document.getElementById('maintenance-screen').classList.toggle('hidden', !(feats.mt && !state.adminLoggedIn));
        document.getElementById('toggle-review-form-btn').classList.toggle('hidden', feats.rv === false);
      }

      function renderHomePromos() {
        var wrap = document.getElementById('home-promo-badges');
        if (!wrap) return;
        var active = getPromos().filter(isPromoValid);
        if (!active.length) {
          wrap.innerHTML = '<span>Masukkan kode voucher saat pemesanan bila ada.</span>';
          return;
        }
        wrap.innerHTML = active.slice(0, 3).map(function (p) {
          var valTxt = p.discount_type === 'PERCENT' ? (p.discount_value + '%') : rupiah(p.discount_value);
          return '<button type="button" data-copy="' + esc(p.code) + '" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft text-accent-dark font-mono font-bold text-[11px] hover:bg-accent hover:text-white transition">' +
            esc(p.code) + ' (' + valTxt + ') · <span class="font-sans font-medium">' + esc(formatPromoRemaining(p.valid_until)) + '</span></button>';
        }).join('');
      }

      /* ════ RENDER CATALOG ════ */
      function renderCategories() {
        document.getElementById('hero-cat-pills').innerHTML = CATEGORIES.map(function (c) {
          var active = state.category === c.id;
          return '<button type="button" data-cat="' + c.id + '" class="tap-target btn-tactile shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border ' +
            (active ? 'bg-ink text-white border-ink' : 'bg-white text-slate-600 border-slate-200 hover:border-ink hover:text-ink') + '">' + esc(c.name) + '</button>';
        }).join('');
      }

      function renderServices() {
        var q = state.search.trim().toLowerCase();
        var list = SERVICES.filter(function (s) {
          var okCat = state.category === 'all' || s.category_id === state.category;
          var okQ = !q || s.name.toLowerCase().indexOf(q) !== -1 || s.short_description.toLowerCase().indexOf(q) !== -1;
          return okCat && okQ;
        });
        if (state.sort === 'price_asc') list.sort(function (a, b) { return a.price - b.price; });
        else if (state.sort === 'price_desc') list.sort(function (a, b) { return b.price - a.price; });
        else list.sort(function (a, b) { return b.order_count - a.order_count; });

        var grid = document.getElementById('services-grid');
        var empty = document.getElementById('services-empty');
        if (!list.length) {
          grid.innerHTML = '';
          empty.classList.remove('hidden');
          return;
        }
        empty.classList.add('hidden');

        grid.innerHTML = list.map(function (s) {
          var isSel = !!state.selectedIds[s.id];
          var durTxt = s.duration_minutes >= 60 ? (s.duration_minutes / 60).toFixed(s.duration_minutes % 60 ? 1 : 0) + ' jam' : s.duration_minutes + ' mnt';
          var hasImg = !!s.image_url;
          return '<article class="m3-card svc-anim-card group bg-white ' + (isSel ? 'ring-2 ring-accent' : '') + ' rounded-[28px] overflow-hidden flex flex-col justify-between">' +
            '<div>' +
              (hasImg
                ? '<div class="editorial-frame relative aspect-[4/3] bg-slate-100 overflow-hidden">' +
                    '<img src="' + s.image_url + '" alt="' + esc(s.name) + '" width="640" height="480" loading="lazy" decoding="async" class="w-full h-full object-cover" />' +
                    (s.badge ? '<span class="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-white text-ink shadow-sm">' + esc(s.badge) + '</span>' : '') +
                  '</div>'
                : '<div class="p-4 pb-0 flex items-center justify-between">' +
                    '<div class="w-11 h-11 rounded-2xl bg-paper border border-slate-200 text-ink flex items-center justify-center"><i data-lucide="' + s.icon + '" class="w-5 h-5"></i></div>' +
                    (s.badge ? '<span class="text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">' + esc(s.badge) + '</span>' : '') +
                  '</div>') +
              '<div class="p-4">' +
                '<h3 class="font-display font-bold text-lg text-ink leading-snug">' + esc(s.name) + '</h3>' +
                '<p class="text-xs text-slate-600 mt-1.5 leading-relaxed">' + esc(s.short_description) + '</p>' +
                '<div class="flex items-center gap-3 mt-3 text-[11px] font-medium text-slate-500">' +
                  '<span class="inline-flex items-center gap-1"><i data-lucide="clock" class="w-3.5 h-3.5"></i>' + durTxt + '</span>' +
                  '<span class="inline-flex items-center gap-1"><i data-lucide="trending-up" class="w-3.5 h-3.5"></i>' + s.order_count + ' order</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="px-4 pb-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">' +
              '<div>' +
                '<div class="text-[10px] font-medium text-slate-400">Mulai dari</div>' +
                '<div class="font-mono text-sm sm:text-base font-bold text-ink">' + rupiah(s.price) + '</div>' +
              '</div>' +
              '<button type="button" data-toggle-svc="' + s.id + '" class="tap-target btn-tactile px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ' +
                (isSel ? 'bg-emerald-600 text-white' : 'bg-ink hover:bg-accent text-white') + '">' +
                '<i data-lucide="' + (isSel ? 'check' : 'plus') + '" class="w-3.5 h-3.5"></i>' +
                '<span>' + (isSel ? 'Dipilih' : 'Tambah') + '</span>' +
              '</button>' +
            '</div>' +
          '</article>';
        }).join('');

        refreshIcons();
        updateCartBars();
      }

      function updateCartBars() {
        var count = getSelectedServices().length;
        var p = calcPricing();
        var badge = document.getElementById('header-cart-badge');
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);

        var mbar = document.getElementById('mobile-cart-bar');
        document.getElementById('mbar-count').textContent = count;
        document.getElementById('mbar-total').textContent = rupiah(p.total_amount);
        mbar.classList.toggle('hidden', count === 0);
      }

      /* ════ REVIEWS & FAQ ════ */
      function getAllReviews() {
        var saved = lsGet('bk_reviews', []);
        return DEF_REVIEWS.concat(Array.isArray(saved) ? saved : []);
      }
      function renderReviews() {
        var all = getAllReviews();
        var replies = lsGet('bk_replies', {}) || {};
        var avg = all.length ? (all.reduce(function (a, r) { return a + (Number(r.bintang) || 5); }, 0) / all.length).toFixed(1) : '4.9';
        document.getElementById('trust-rating').textContent = avg;

        document.getElementById('reviews-grid').innerHTML = all.slice().reverse().slice(0, 6).map(function (r) {
          var init = String(r.nama || 'U').split(' ').map(function (w) { return w[0] || ''; }).join('').toUpperCase().slice(0, 2);
          var rk = r.nama + '|' + String(r.teks || '').slice(0, 20);
          var rep = replies[rk];
          var stars = '';
          for (var i = 1; i <= 5; i++) stars += '<i data-lucide="star" class="w-3.5 h-3.5 ' + (i <= r.bintang ? 'fill-amber-400 text-amber-400' : 'text-slate-300') + '"></i>';
          return '<div class="bg-white border border-slate-200 rounded-2xl p-5 shadow-soft flex flex-col justify-between">' +
            '<div>' +
              '<div class="flex items-center gap-0.5 mb-3">' + stars + '</div>' +
              '<p class="text-sm text-slate-700 leading-relaxed">"' + esc(r.teks) + '"</p>' +
              (rep ? '<div class="mt-3 p-3 rounded-xl bg-accent-soft border-l-2 border-accent text-xs text-slate-700"><div class="font-bold text-accent mb-0.5">Balasan BisaKok</div>' + esc(rep) + '</div>' : '') +
            '</div>' +
            '<div class="flex items-center gap-3 mt-5 pt-3 border-t border-slate-100">' +
              '<div class="w-9 h-9 rounded-full bg-ink text-white font-display font-bold text-xs flex items-center justify-center shrink-0">' + esc(init) + '</div>' +
              '<div><div class="text-sm font-bold text-ink">' + esc(r.nama) + '</div><div class="text-[11px] text-slate-600">' + esc(r.layanan) + '</div></div>' +
            '</div>' +
          '</div>';
        }).join('');
        refreshIcons();
      }
      function renderStarPicker() {
        document.getElementById('rv-star-row').innerHTML = [1, 2, 3, 4, 5].map(function (n) {
          return '<button type="button" data-rv-star="' + n + '" class="tap-target p-1 transition hover:scale-110"><i data-lucide="star" class="w-6 h-6 ' + (n <= state.rvStar ? 'fill-amber-400 text-amber-400' : 'text-slate-300') + '"></i></button>';
        }).join('');
        refreshIcons();
      }
      function renderFaqs() {
        var custom = lsGet('bk_faqs', []);
        var list = (Array.isArray(custom) && custom.length) ? DEF_FAQS.concat(custom) : DEF_FAQS;
        document.getElementById('faq-list').innerHTML = list.map(function (f, i) {
          return '<div class="bg-white/90 rounded-3xl px-5 sm:px-6 shadow-soft transition hover:bg-white">' +
            '<button type="button" data-faq-toggle="' + i + '" class="tap-target w-full py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-ink hover:text-accent transition">' +
              '<span>' + esc(f.q) + '</span>' +
              '<i data-lucide="plus" id="faq-ico-' + i + '" class="w-4 h-4 text-accent shrink-0 transition-transform duration-200"></i>' +
            '</button>' +
            '<div id="faq-ans-' + i + '" class="hidden pb-4 text-sm text-slate-600 leading-relaxed max-w-2xl">' + esc(f.a) + '</div>' +
          '</div>';
        }).join('');
        refreshIcons();
      }

      /* ════ MULTI-STEP BOOKING ════ */
      function openBooking(step) {
        if (typeof step === 'number') state.step = step;
        if (state.step === 5 && !state.lastBooking) state.step = 1;
        document.getElementById('booking-modal').classList.remove('hidden');
        lockPageScroll();
        renderBookingStep();
      }
      function closeBooking() {
        document.getElementById('booking-modal').classList.add('hidden');
        unlockPageScroll();
      }
      function renderStepper() {
        var labels = ['Layanan', 'Jadwal', 'Data', 'Tagihan'];
        var subs = {
          1: 'Langkah 1 dari 4 · Pilih layanan & paket tambahan',
          2: 'Langkah 2 dari 4 · Kalender slot & lokasi pengerjaan',
          3: 'Langkah 3 dari 4 · Data pemesan & redeem voucher',
          4: 'Langkah 4 dari 4 · Tagihan pembayaran & kirim ke WA',
          5: 'Pesanan berhasil tercatat'
        };
        document.getElementById('step-subtitle').textContent = subs[state.step] || '';
        document.getElementById('booking-stepper').innerHTML = labels.map(function (lbl, idx) {
          var n = idx + 1;
          var done = state.step > n || state.step === 5;
          var active = state.step === n;
          return '<div class="flex flex-col gap-1">' +
            '<div class="h-1.5 rounded-full transition-colors ' + (done ? 'bg-emerald-500' : (active ? 'bg-accent' : 'bg-slate-200')) + '"></div>' +
            '<span class="text-[10px] font-bold ' + (active ? 'text-accent' : (done ? 'text-emerald-700' : 'text-slate-400')) + '">' + n + '. ' + lbl + '</span>' +
          '</div>';
        }).join('');
      }

      function renderBookingStep() {
        renderStepper();
        var body = document.getElementById('booking-body');
        var footer = document.getElementById('booking-footer');
        var p = calcPricing();
        var cfg = getSettings();

        if (state.step === 1) {
          body.innerHTML = '<div class="step-enter space-y-5">' +
            '<div>' +
              '<h3 class="text-sm font-bold text-ink mb-2.5">Pilih Layanan (boleh lebih dari 1)</h3>' +
              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
                SERVICES.map(function (s) {
                  var isSel = !!state.selectedIds[s.id];
                  return '<button type="button" data-modal-svc="' + s.id + '" class="tap-target btn-tactile text-left p-3 rounded-2xl border flex items-center gap-3 ' +
                    (isSel ? 'border-accent bg-accent-soft' : 'border-slate-200 bg-white hover:border-slate-300') + '">' +
                    '<div class="w-9 h-9 rounded-xl ' + (isSel ? 'bg-accent text-white' : 'bg-slate-100 text-ink') + ' flex items-center justify-center shrink-0"><i data-lucide="' + s.icon + '" class="w-4 h-4"></i></div>' +
                    '<div class="min-w-0 flex-1"><div class="text-sm font-bold text-ink truncate">' + esc(s.name) + '</div><div class="font-mono text-xs font-bold text-accent">' + rupiah(s.price) + '</div></div>' +
                    '<i data-lucide="' + (isSel ? 'check-circle-2' : 'circle') + '" class="w-5 h-5 ' + (isSel ? 'text-accent' : 'text-slate-300') + ' shrink-0"></i>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div>' +
              '<label class="block text-sm font-bold text-ink mb-2">Durasi</label>' +
              '<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">' +
                DURATIONS.map(function (d) {
                  var act = state.durationId === d.id;
                  return '<button type="button" data-dur="' + d.id + '" class="tap-target btn-tactile px-3 py-2.5 rounded-xl border text-xs font-bold ' + (act ? 'bg-ink text-white border-ink' : 'bg-white text-slate-700 border-slate-200') + '">' + esc(d.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div>' +
              '<h3 class="text-sm font-bold text-ink mb-2">Add-on Tambahan <span class="font-normal text-xs text-slate-500">(opsional)</span></h3>' +
              '<div class="space-y-2">' +
                ADDONS.map(function (a) {
                  var ck = !!state.selectedAddons[a.id];
                  return '<button type="button" data-addon="' + a.id + '" class="tap-target btn-tactile w-full flex items-center justify-between gap-3 p-3 rounded-xl border bg-white text-left ' + (ck ? 'border-accent bg-accent-soft' : 'border-slate-200') + '">' +
                    '<span class="text-xs sm:text-sm font-semibold text-ink">' + esc(a.name) + '</span>' +
                    '<span class="font-mono text-xs font-bold ' + (ck ? 'text-accent' : 'text-slate-600') + '">+' + rupiah(a.price) + '</span>' +
                  '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>';
          footer.innerHTML = '<div class="flex items-center justify-between gap-3">' +
            '<div><div class="text-[11px] text-slate-500 font-medium">Estimasi sementara</div><div class="font-mono text-lg font-bold text-ink">' + rupiah(p.total_amount + p.discount_amount) + '</div></div>' +
            '<button type="button" id="next-step-1" class="tap-target btn-tactile px-6 py-3 rounded-xl bg-accent hover:bg-accent-dark text-white font-bold text-sm inline-flex items-center gap-2"><span>Pilih Jadwal</span><i data-lucide="arrow-right" class="w-4 h-4"></i></button>' +
          '</div>';
        } else if (state.step === 2) {
          body.innerHTML = '<div class="step-enter space-y-4">' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-4">' +
              '<div class="flex items-center justify-between mb-3">' +
                '<button type="button" id="cal-prev-btn" class="tap-target w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>' +
                '<span id="bk-cal-title" class="font-display font-bold text-sm text-ink"></span>' +
                '<button type="button" id="cal-next-btn" class="tap-target w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>' +
              '</div>' +
              '<div id="bk-cal-grid" class="grid grid-cols-7 gap-1 text-center"></div>' +
              '<div id="slot-cap-info" class="mt-3 text-center text-[11px] font-medium text-slate-500">Pilih tanggal hijau untuk melihat sisa kuota slot harian.</div>' +
            '</div>' +
            '<div>' +
              '<label class="block text-sm font-bold text-ink mb-2">Slot Jam Mulai</label>' +
              '<div class="grid grid-cols-4 sm:grid-cols-7 gap-2">' +
                TIME_SLOTS.map(function (t) {
                  var act = state.time === t;
                  return '<button type="button" data-time="' + t + '" class="tap-target btn-tactile py-2.5 rounded-xl border font-mono text-xs font-bold ' + (act ? 'bg-accent text-white border-accent' : 'bg-white text-slate-700 border-slate-200 hover:border-ink') + '">' + t + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="space-y-3">' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Alamat / Lokasi *</label><input id="bk-location" type="text" value="' + esc(state.address) + '" placeholder="Contoh: Mataram, Lombok / Epicentrum Mall" class="w-full px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-sm outline-none focus:border-ink"/></div>' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Catatan Khusus <span class="font-normal text-slate-400">(opsional)</span></label><textarea id="bk-notes" rows="2" placeholder="Dresscode, titik temu, atau request spesifik..." class="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-sm outline-none focus:border-ink">' + esc(state.notes) + '</textarea></div>' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Foto Referensi <span class="font-normal text-slate-400">(opsional)</span></label><input id="bk-photo" type="file" accept="image/*" class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-ink"/>' + (state.refPhotoName ? '<div class="mt-1.5 text-xs font-semibold text-emerald-700">Terlampir: ' + esc(state.refPhotoName) + '</div>' : '') + '</div>' +
            '</div>' +
            '<p id="step2-err" class="hidden text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"></p>' +
          '</div>';
          renderBookingCalendar();
          footer.innerHTML = '<div class="flex items-center justify-between gap-3">' +
            '<button type="button" data-prev-step="1" class="tap-target px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm">Kembali</button>' +
            '<button type="button" id="next-step-2" class="tap-target btn-tactile flex-1 sm:flex-none px-6 py-3 rounded-xl bg-accent hover:bg-accent-dark text-white font-bold text-sm inline-flex items-center justify-center gap-2"><span>Data Pemesan</span><i data-lucide="arrow-right" class="w-4 h-4"></i></button>' +
          '</div>';
        } else if (state.step === 3) {
          body.innerHTML = '<div class="step-enter space-y-4">' +
            '<div class="space-y-3">' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap *</label><input id="bk-name" type="text" value="' + esc(state.name) + '" placeholder="Contoh: Budi Santoso" class="w-full px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-sm outline-none focus:border-ink"/></div>' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp Aktif *</label><input id="bk-phone" type="tel" inputmode="numeric" pattern="[0-9]*" maxlength="15" data-numeric-only="true" value="' + esc(state.whatsapp) + '" placeholder="Contoh: 081234567890 (hanya angka)" class="w-full px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-sm font-mono outline-none focus:border-ink"/><p id="bk-phone-hint" class="hidden text-[11px] font-semibold text-amber-700 mt-1">Hanya boleh memasukkan angka (0–9).</p></div>' +
              '<div><label class="block text-xs font-bold text-slate-700 mb-1">Email <span class="font-normal text-slate-400">(opsional)</span></label><input id="bk-email" type="email" value="' + esc(state.email) + '" placeholder="nama@email.com" class="w-full px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-sm outline-none focus:border-ink"/></div>' +
            '</div>' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-4">' +
              '<label class="block text-xs font-bold text-slate-700 mb-2">Kode Promo</label>' +
              '<div class="flex gap-2">' +
                '<input id="bk-promo" type="text" value="' + esc(state.promoInput) + '" placeholder="HEMAT10 / BISAKOK15" class="flex-1 uppercase font-mono px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold outline-none focus:border-ink"/>' +
                '<button type="button" id="apply-promo-btn" class="tap-target px-4 py-2.5 rounded-xl bg-ink hover:bg-slate-800 text-white font-bold text-xs shrink-0">Terapkan</button>' +
              '</div>' +
              (state.appliedPromo ? '<div class="mt-2 flex items-center justify-between gap-2 text-xs font-bold text-emerald-700"><span>✓ ' + esc(state.appliedPromo) + ' aktif (-' + rupiah(p.discount_amount) + ') · ' + esc(formatPromoRemaining((getPromos().find(function(x){return x.code===state.appliedPromo;})||{}).valid_until)) + '</span><button type="button" id="remove-promo-btn" class="text-red-600 underline shrink-0">Hapus</button></div>' : '') +
            '</div>' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-4 text-sm space-y-2">' +
              '<div class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Rincian Transparan</div>' +
              '<div class="flex justify-between"><span class="text-slate-600">Subtotal layanan (' + esc(p.dur.label) + ')</span><span class="font-mono font-bold">' + rupiah(p.items_subtotal) + '</span></div>' +
              (p.addon_other > 0 ? '<div class="flex justify-between"><span class="text-slate-600">Add-on layanan</span><span class="font-mono font-bold">' + rupiah(p.addon_other) + '</span></div>' : '') +
              (p.transport_fee > 0 ? '<div class="flex justify-between"><span class="text-slate-600">Biaya transport luar kota</span><span class="font-mono font-bold">' + rupiah(p.transport_fee) + '</span></div>' : '') +
              (p.discount_amount > 0 ? '<div class="flex justify-between text-emerald-700"><span>Diskon (' + esc(state.appliedPromo) + ')</span><span class="font-mono font-bold">-' + rupiah(p.discount_amount) + '</span></div>' : '') +
              '<div class="pt-2.5 border-t border-slate-100 flex justify-between text-base"><span class="font-bold text-ink">Total Akhir</span><span class="font-mono font-extrabold text-accent">' + rupiah(p.total_amount) + '</span></div>' +
            '</div>' +
            '<p id="step3-err" class="hidden text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"></p>' +
          '</div>';
          footer.innerHTML = '<div class="flex items-center justify-between gap-3">' +
            '<button type="button" data-prev-step="2" class="tap-target px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm">Kembali</button>' +
            '<button type="button" id="next-step-3" class="tap-target btn-tactile flex-1 sm:flex-none px-6 py-3 rounded-xl bg-accent hover:bg-accent-dark text-white font-bold text-sm inline-flex items-center justify-center gap-2"><span>Buat Pesanan &amp; Tagihan</span><i data-lucide="receipt" class="w-4 h-4"></i></button>' +
          '</div>';
        } else if (state.step === 4 && state.lastBooking) {
          var b4 = state.lastBooking;
          var allowed4 = getAllowedForBooking(b4.items);
          if (allowed4.methods.indexOf(state.paymentMethod) === -1) state.paymentMethod = allowed4.methods[0];
          var methods4 = ALL_PAY_METHODS.filter(function (m) { return allowed4.methods.indexOf(m.id) !== -1; });
          var isDirect = state.paymentMethod === 'QRIS' || state.paymentMethod === 'DANA';
          var dpAmt = b4.pricing.dp_amount || Math.round((b4.pricing.total_amount * 0.3) / 1000) * 1000;
          if (allowed4.require_dp && state.paymentType !== 'FULL') state.paymentType = 'DP';
          var payDue = state.paymentType === 'DP' ? dpAmt : (isDirect ? b4.pricing.total_amount : 0);
          var waText4 = 'Halo Admin ' + cfg.brand + '!\n\n' +
            'Konfirmasi Pesanan & Tagihan:\n' +
            '*ID Invoice:* ' + b4.booking_id + '\n' +
            '*Nama:* ' + b4.customer.name + '\n' +
            '*WhatsApp:* ' + b4.customer.whatsapp + '\n' +
            '*Layanan:* ' + b4.items.map(function (i) { return i.name; }).join(', ') + '\n' +
            '*Durasi:* ' + b4.duration_label + '\n' +
            '*Jadwal:* ' + formatIndoDate(b4.schedule.date) + ' jam ' + b4.schedule.time_slot + '\n' +
            '*Lokasi:* ' + b4.customer.address + '\n' +
            '*Metode Bayar:* ' + state.paymentMethod + ' (' + (state.paymentType === 'DP' ? 'DP 30% ' + rupiah(dpAmt) : (isDirect ? 'Lunas ' + rupiah(b4.pricing.total_amount) : 'Bayar saat bertemu/nanti')) + ')\n' +
            (b4.pricing.promo_code ? '*Voucher:* ' + b4.pricing.promo_code + ' (-' + rupiah(b4.pricing.discount_amount) + ')\n' : '') +
            '*Total Tagihan:* ' + rupiah(b4.pricing.total_amount) + '\n' +
            (state.proofFileName ? '*Bukti Bayar:* ' + state.proofFileName + '\n' : '') +
            '*Catatan:* ' + (b4.customer.notes || '-') + '\n\nMohon konfirmasi pesanan saya ya, terima kasih!';
          var waLink4 = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(waText4);

          body.innerHTML = '<div class="step-enter space-y-4">' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-2">' +
              '<div><div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tagihan Pesanan</div><div class="font-mono text-lg font-extrabold text-ink">' + esc(b4.booking_id) + '</div></div>' +
              '<button type="button" data-copy="' + esc(b4.booking_id) + '" class="tap-target px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink inline-flex items-center gap-1"><i data-lucide="copy" class="w-3.5 h-3.5"></i>Salin ID</button>' +
            '</div>' +
            '<div class="grid grid-cols-2 gap-2">' +
              '<button type="button" data-pay-type="FULL" class="tap-target btn-tactile p-3 rounded-2xl border text-left ' + (state.paymentType === 'FULL' ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-ink') + '"><div class="text-xs font-bold">' + (isDirect ? 'Bayar Lunas' : 'Tanpa DP') + '</div><div class="font-mono text-sm font-bold mt-0.5">' + (isDirect ? rupiah(b4.pricing.total_amount) : 'Rp0 sekarang') + '</div></button>' +
              '<button type="button" data-pay-type="DP" class="tap-target btn-tactile p-3 rounded-2xl border text-left ' + (state.paymentType === 'DP' ? 'border-ink bg-ink text-white' : 'border-slate-200 bg-white text-ink') + '"><div class="text-xs font-bold">' + (allowed4.require_dp ? 'Wajib DP 30%' : 'DP 30% (Opsional)') + '</div><div class="font-mono text-sm font-bold mt-0.5">' + rupiah(dpAmt) + '</div></button>' +
            '</div>' +
            '<div class="grid grid-cols-2 gap-2">' +
              methods4.map(function (m) {
                var act = state.paymentMethod === m.id;
                return '<button type="button" data-pay="' + m.id + '" class="tap-target btn-tactile p-3 rounded-2xl border flex items-center gap-2.5 bg-white text-left ' + (act ? 'border-accent bg-accent-soft' : 'border-slate-200') + '">' +
                  '<div class="w-9 h-9 rounded-xl ' + (act ? 'bg-accent text-white' : 'bg-slate-100 text-ink') + ' flex items-center justify-center shrink-0"><i data-lucide="' + m.icon + '" class="w-4 h-4"></i></div>' +
                  '<span class="text-xs font-bold text-ink leading-tight">' + esc(m.short) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
            (state.paymentMethod === 'QRIS'
              ? '<div class="bg-white border border-slate-200 rounded-3xl p-4 text-center shadow-soft">' +
                  '<div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Scan QRIS · Tagihan Saat Ini</div>' +
                  '<div class="font-mono text-2xl font-extrabold text-accent mt-0.5 mb-3">' + rupiah(payDue || b4.pricing.total_amount) + '</div>' +
                  '<div class="max-w-[205px] mx-auto rounded-2xl overflow-hidden border border-slate-200 p-1.5 bg-white"><img src="assets/images/qris-usaha-moond.jpg" alt="QRIS USAHA MOOND" class="w-full h-auto rounded-xl block"/></div>' +
                  '<div class="text-xs font-bold text-ink mt-2">USAHA MOOND</div><div class="font-mono text-[11px] text-slate-500">NMID: ID1026514144611</div>' +
                  '<div class="mt-3 flex justify-center gap-2"><a href="assets/images/qris-usaha-moond.jpg" download="QRIS-USAHA-MOOND.jpeg" class="tap-target inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white text-xs font-bold"><i data-lucide="download" class="w-3.5 h-3.5"></i>Simpan QRIS</a><button type="button" data-copy="ID1026514144611" class="tap-target px-4 py-2 rounded-full bg-slate-100 text-ink text-xs font-bold">Salin NMID</button></div>' +
                '</div>'
              : (state.paymentMethod === 'DANA'
                  ? '<div class="rounded-3xl bg-[#0061FF] text-white p-5 flex items-center justify-between gap-3"><div><div class="text-[10px] uppercase tracking-wider text-blue-100 font-bold">Transfer ke DANA Resmi</div><div class="font-mono text-xl font-bold mt-0.5">0838-4337-0101</div><div class="text-xs text-blue-100">a.n. ' + esc(cfg.danaName) + ' · Tagihan: <strong class="text-white">' + rupiah(payDue || b4.pricing.total_amount) + '</strong></div></div><button type="button" data-copy="083843370101" class="tap-target shrink-0 px-4 py-2 rounded-full bg-white text-[#0061FF] text-xs font-bold">Salin</button></div>'
                  : '<div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 leading-relaxed"><strong>' + esc(state.paymentMethod === 'COD' ? 'Bayar di Tempat:' : 'Bayar Nanti:') + '</strong> ' + (payDue > 0 ? 'Lakukan pembayaran DP <strong>' + rupiah(payDue) + '</strong> via QRIS/DANA untuk mengunci jadwal, sisanya dibayar saat selesai.' : 'Tidak ada pembayaran di muka. Total <strong>' + rupiah(b4.pricing.total_amount) + '</strong> dibayar sesuai kesepakatan lewat WhatsApp.') + '</div>')) +
            (isDirect
              ? '<div class="bg-white border border-slate-200 rounded-2xl p-4"><label class="block text-xs font-bold text-slate-700 mb-1.5">Upload Bukti Pembayaran <span class="font-normal text-slate-400">(opsional)</span></label><input id="bk-proof" type="file" accept="image/*" class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700"/>' + (state.proofFileName ? '<div class="mt-1.5 text-xs font-bold text-emerald-700">✓ Terlampir: ' + esc(state.proofFileName) + '</div>' : '') + '</div>'
              : '') +
          '</div>';
          footer.innerHTML = '<div class="flex flex-col sm:flex-row gap-2.5">' +
            '<a id="wa-confirm-final" href="' + waLink4 + '" target="_blank" rel="noopener noreferrer" class="tap-target btn-tactile flex-1 inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-sm py-3.5 px-5 rounded-full"><i data-lucide="message-circle" class="w-5 h-5"></i><span>Kirim Pesanan ke WhatsApp</span></a>' +
            '<button type="button" data-track-order="' + esc(b4.booking_id) + '" class="tap-target px-5 py-3.5 rounded-full bg-slate-100 hover:bg-slate-200 text-ink font-bold text-sm">Lacak</button>' +
          '</div>';
        } else if (state.step === 5 && state.lastBooking) {
          var b = state.lastBooking;
          var st = statusMeta(b.order_status);
          var waText = 'Halo Admin ' + cfg.brand + '!\n\nSaya telah membuat pesanan:\n' +
            '*ID Invoice:* ' + b.booking_id + '\n' +
            '*Nama:* ' + b.customer.name + '\n' +
            '*WhatsApp:* ' + b.customer.whatsapp + '\n' +
            '*Layanan:* ' + b.items.map(function (i) { return i.name; }).join(', ') + '\n' +
            '*Durasi:* ' + b.duration_label + '\n' +
            '*Jadwal:* ' + formatIndoDate(b.schedule.date) + ' jam ' + b.schedule.time_slot + '\n' +
            '*Lokasi:* ' + b.customer.address + '\n' +
            '*Pembayaran:* ' + b.payment.method + ' (' + b.payment.type + ' ' + rupiah(b.payment.amount_paid) + ')\n' +
            (b.pricing.promo_code ? '*Promo:* ' + b.pricing.promo_code + ' (-' + rupiah(b.pricing.discount_amount) + ')\n' : '') +
            '*Total Akhir:* ' + rupiah(b.pricing.total_amount) + '\n' +
            '*Catatan:* ' + (b.customer.notes || '-') + '\n\nMohon konfirmasinya, terima kasih!';
          var waLink = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(waText);

          body.innerHTML = '<div class="step-enter text-center py-2">' +
            '<div class="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">' +
              '<svg class="w-9 h-9 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path class="check-path" d="M5 13l4 4L19 7"/></svg>' +
            '</div>' +
            '<h3 class="font-display text-2xl font-extrabold text-ink">Pesanan Diterima!</h3>' +
            '<p class="text-xs text-slate-600 mt-1">Slot jadwal kamu sudah diamankan secara otomatis.</p>' +
            '<div class="mt-4 bg-white border border-slate-200 rounded-2xl p-4">' +
              '<div class="text-[10px] font-bold uppercase tracking-widest text-slate-400">ID Pesanan Unik</div>' +
              '<div class="font-mono text-xl sm:text-2xl font-bold text-ink mt-1">' + esc(b.booking_id) + '</div>' +
              '<div class="mt-3 flex items-center justify-center gap-2">' +
                '<span class="text-xs font-bold px-3 py-1 rounded-full border ' + st.cls + '">' + esc(st.label) + '</span>' +
                '<button type="button" data-copy="' + esc(b.booking_id) + '" class="tap-target inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-ink"><i data-lucide="copy" class="w-3.5 h-3.5"></i>Salin ID</button>' +
              '</div>' +
            '</div>' +
            '<div class="mt-4 bg-white border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-1.5">' +
              '<div class="flex justify-between"><span class="text-slate-500">Layanan</span><span class="font-semibold text-right">' + esc(b.items.map(function (i) { return i.name; }).join(', ')) + '</span></div>' +
              '<div class="flex justify-between"><span class="text-slate-500">Jadwal</span><span class="font-semibold">' + esc(formatIndoDate(b.schedule.date)) + ' · ' + esc(b.schedule.time_slot) + '</span></div>' +
              '<div class="flex justify-between pt-2 border-t border-slate-100 text-sm"><span class="font-bold">Total</span><span class="font-mono font-extrabold text-accent">' + rupiah(b.pricing.total_amount) + '</span></div>' +
            '</div>' +
          '</div>';
          footer.innerHTML = '<div class="flex flex-col sm:flex-row gap-2.5">' +
            '<a href="' + waLink + '" target="_blank" rel="noopener noreferrer" class="tap-target btn-tactile flex-1 inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-sm py-3.5 px-5 rounded-xl"><i data-lucide="message-circle" class="w-5 h-5"></i><span>Konfirmasi via WhatsApp</span></a>' +
            '<button type="button" data-track-order="' + esc(b.booking_id) + '" class="tap-target px-5 py-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-ink font-bold text-sm">Lacak Status</button>' +
          '</div>';
        }
        refreshIcons();
      }

      function renderBookingCalendar() {
        var months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        var days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        var titleEl = document.getElementById('bk-cal-title');
        var gridEl = document.getElementById('bk-cal-grid');
        if (!titleEl || !gridEl) return;

        titleEl.textContent = months[state.calMonth] + ' ' + state.calYear;
        var first = new Date(state.calYear, state.calMonth, 1).getDay();
        var total = new Date(state.calYear, state.calMonth + 1, 0).getDate();
        var today = new Date(); today.setHours(0, 0, 0, 0);

        var html = days.map(function (d) { return '<div class="text-[10px] font-bold text-slate-400 py-1 uppercase">' + d + '</div>'; }).join('');
        for (var i = 0; i < first; i++) html += '<div></div>';
        for (var d = 1; d <= total; d++) {
          var dt = new Date(state.calYear, state.calMonth, d); dt.setHours(0, 0, 0, 0);
          var ds = state.calYear + '-' + String(state.calMonth + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
          var slot = getSlot(ds);
          var past = dt < today;
          var full = !past && (!slot.is_available || slot.booked >= slot.capacity);
          var sel = state.date === ds;
          var cls = 'py-2 rounded-lg text-xs font-bold transition ';
          if (sel) cls += 'bg-accent text-white shadow-sm';
          else if (past) cls += 'text-slate-300 cursor-not-allowed';
          else if (full) cls += 'bg-red-50 text-red-500 line-through cursor-not-allowed';
          else cls += 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100';
          html += '<button type="button" ' + ((past || full) ? 'disabled' : 'data-cal-date="' + ds + '"') + ' class="' + cls + '">' + d + '</button>';
        }
        gridEl.innerHTML = html;

        var info = document.getElementById('slot-cap-info');
        if (info && state.date) {
          var s = getSlot(state.date);
          var rem = Math.max(0, s.capacity - s.booked);
          info.textContent = formatIndoDate(state.date) + ' · Sisa ' + rem + ' dari ' + s.capacity + ' slot tersedia';
        }
      }

      /* ════ TRACKING ════ */
      function openTracking(prefill) {
        document.getElementById('tracking-modal').classList.remove('hidden');
        lockPageScroll();
        if (prefill) {
          document.getElementById('track-input').value = prefill;
          doTrack(prefill);
        } else { document.getElementById('tracking-result').innerHTML = ''; }
        refreshIcons();
      }
      function closeTracking() {
        document.getElementById('tracking-modal').classList.add('hidden');
        unlockPageScroll();
      }
      function doTrack(raw) {
        var q = String(raw || '').trim().toLowerCase();
        var res = document.getElementById('tracking-result');
        if (!q) {
          res.innerHTML = '<div class="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">Masukkan ID Invoice atau nomor WhatsApp.</div>';
          return;
        }
        var qDigits = q.replace(/\D/g, '');
        var matches = getBookings().filter(function (b) {
          return b.booking_id.toLowerCase() === q || (qDigits && String(b.customer.whatsapp || '').replace(/\D/g, '') === qDigits);
        });
        if (!matches.length) {
          res.innerHTML = '<div class="bg-white border border-slate-200 rounded-2xl p-6 text-center"><i data-lucide="search-x" class="w-8 h-8 text-slate-300 mx-auto mb-2"></i><div class="font-bold text-sm">Pesanan tidak ditemukan</div></div>';
          refreshIcons();
          return;
        }
        var labels = ['Menunggu', 'Dijadwalkan', 'Dikerjakan', 'Selesai'];
        res.innerHTML = matches.map(function (b) {
          var st = statusMeta(b.order_status);
          var isCancel = b.order_status === 'cancelled';
          return '<div class="bg-white border border-slate-200 rounded-2xl p-4 mb-3 shadow-soft">' +
            '<div class="flex items-start justify-between gap-2 mb-3">' +
              '<div><div class="text-[10px] font-bold uppercase text-slate-400">Invoice</div><div class="font-mono text-sm font-bold text-ink">' + esc(b.booking_id) + '</div></div>' +
              '<span class="text-[11px] font-bold px-2.5 py-1 rounded-full border ' + st.cls + '">' + esc(st.label) + '</span>' +
            '</div>' +
            (!isCancel
              ? '<div class="grid grid-cols-4 gap-1 my-4">' + labels.map(function (l, i) {
                  var on = st.step >= i;
                  return '<div class="text-center"><div class="h-1.5 rounded-full ' + (on ? 'bg-emerald-500' : 'bg-slate-200') + '"></div><div class="text-[10px] font-bold mt-1.5 ' + (on ? 'text-emerald-700' : 'text-slate-400') + '">' + l + '</div></div>';
                }).join('') + '</div>'
              : '<div class="text-xs font-semibold text-red-700 bg-red-50 rounded-xl p-2.5 my-3">Pesanan dibatalkan.</div>') +
            '<div class="text-xs space-y-1 pt-2 border-t border-slate-100">' +
              '<div class="flex justify-between"><span class="text-slate-500">Pemesan</span><span class="font-semibold">' + esc(b.customer.name) + '</span></div>' +
              '<div class="flex justify-between"><span class="text-slate-500">Layanan</span><span class="font-semibold text-right">' + esc(b.items.map(function (i) { return i.name; }).join(', ')) + '</span></div>' +
              '<div class="flex justify-between"><span class="text-slate-500">Jadwal</span><span class="font-semibold">' + esc(formatIndoDate(b.schedule.date)) + ' · ' + esc(b.schedule.time_slot) + '</span></div>' +
              '<div class="flex justify-between"><span class="text-slate-500">Total</span><span class="font-mono font-bold text-accent">' + rupiah(b.pricing.total_amount) + '</span></div>' +
            '</div>' +
          '</div>';
        }).join('');
        refreshIcons();
      }

      /* ════ ADMIN PANEL ════ */
      var ADMIN_TABS = [
        { id: 'bookings', label: 'Pesanan', icon: 'clipboard-list' },
        { id: 'prices', label: 'Harga Jasa', icon: 'tag' },
        { id: 'payrules', label: 'Bayar per Jasa', icon: 'wallet' },
        { id: 'promos', label: 'Voucher', icon: 'ticket' },
        { id: 'slots', label: 'Slot Harian', icon: 'calendar-range' },
        { id: 'status', label: 'Status', icon: 'activity' },
        { id: 'reviews', label: 'Ulasan', icon: 'star' },
        { id: 'settings', label: 'Pengaturan', icon: 'settings' }
      ];
      function openAdmin() {
        document.getElementById('admin-modal').classList.remove('hidden');
        lockPageScroll();
        if (state.adminLoggedIn) showAdminDash();
        else {
          document.getElementById('admin-login-view').classList.remove('hidden');
          document.getElementById('admin-dash-view').classList.add('hidden');
          document.getElementById('admin-logout-btn').classList.add('hidden');
        }
        refreshIcons();
      }
      function closeAdmin() {
        document.getElementById('admin-modal').classList.add('hidden');
        unlockPageScroll();
        if (window.location.hash === '#admin' && window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      }
      function showAdminDash() {
        document.getElementById('admin-login-view').classList.add('hidden');
        document.getElementById('admin-dash-view').classList.remove('hidden');
        document.getElementById('admin-logout-btn').classList.remove('hidden');
        document.getElementById('admin-tabs').innerHTML = ADMIN_TABS.map(function (t) {
          var act = state.adminTab === t.id;
          return '<button type="button" data-admin-tab="' + t.id + '" class="tap-target shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ' + (act ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-100') + '"><i data-lucide="' + t.icon + '" class="w-3.5 h-3.5"></i><span>' + t.label + '</span></button>';
        }).join('');
        renderAdminBody();
        refreshIcons();
      }
      function renderAdminBody() {
        var el = document.getElementById('admin-panel-body');
        if (state.adminTab === 'bookings') {
          var list = getBookings();
          var rev = list.filter(function (b) { return b.order_status !== 'cancelled'; }).reduce(function (a, b) { return a + b.pricing.total_amount; }, 0);
          var pend = list.filter(function (b) { return b.order_status === 'pending'; }).length;
          el.innerHTML =
            '<div class="grid grid-cols-3 gap-3 mb-4">' +
              '<div class="bg-white border border-slate-200 rounded-2xl p-3.5"><div class="text-[11px] text-slate-500">Total Order</div><div class="font-display text-2xl font-extrabold">' + list.length + '</div></div>' +
              '<div class="bg-white border border-slate-200 rounded-2xl p-3.5"><div class="text-[11px] text-slate-500">Menunggu</div><div class="font-display text-2xl font-extrabold text-amber-600">' + pend + '</div></div>' +
              '<div class="bg-white border border-slate-200 rounded-2xl p-3.5"><div class="text-[11px] text-slate-500">Omzet</div><div class="font-mono text-sm sm:text-lg font-bold text-accent mt-1">' + rupiah(rev) + '</div></div>' +
            '</div>' +
            '<div class="space-y-3">' + list.map(function (b) {
              var st = statusMeta(b.order_status);
              return '<div class="bg-white border border-slate-200 rounded-2xl p-4">' +
                '<div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">' +
                  '<div><span class="font-mono font-bold text-sm">' + esc(b.booking_id) + '</span> <span class="text-xs text-slate-500">· ' + esc(b.customer.name) + '</span></div>' +
                  '<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border ' + st.cls + '">' + esc(st.label) + '</span>' +
                '</div>' +
                '<div class="text-xs text-slate-600 mb-3">' + esc(b.items.map(function (i) { return i.name; }).join(', ')) + ' · ' + esc(formatIndoDate(b.schedule.date)) + ' ' + esc(b.schedule.time_slot) + ' · <strong class="font-mono">' + rupiah(b.pricing.total_amount) + '</strong></div>' +
                '<div class="flex flex-wrap gap-2">' +
                  '<select data-adm-status="' + esc(b.booking_id) + '" class="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-paper">' +
                    ORDER_STATUSES.map(function (os) { return '<option value="' + os.key + '"' + (os.key === b.order_status ? ' selected' : '') + '>' + esc(os.label) + '</option>'; }).join('') +
                  '</select>' +
                  '<button type="button" data-adm-del="' + esc(b.booking_id) + '" class="px-3 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-bold">Hapus</button>' +
                '</div>' +
              '</div>';
            }).join('') + '</div>';
        } else if (state.adminTab === 'prices') {
          el.innerHTML = '<div class="space-y-3">' +
            '<p class="text-xs text-slate-600">Atur harga dasar untuk setiap layanan. Perubahan langsung tampil di katalog, formulir pemesanan, dan rincian tagihan.</p>' +
            '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
            SERVICES.map(function (s) {
              var defP = DEFAULT_SERVICE_PRICES[s.id];
              var thumb = s.image_url ? '<img src="' + esc(s.image_url) + '" alt="' + esc(s.name) + '" class="w-12 h-12 rounded-xl object-cover shrink-0 bg-slate-100"/>' : '';
              return '<div class="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3">' +
                thumb +
                '<div class="min-w-0 flex-1">' +
                  '<div class="text-sm font-bold text-ink truncate">' + esc(s.name) + '</div>' +
                  '<div class="text-[11px] text-slate-400 mb-1.5">Default: ' + rupiah(defP) + '</div>' +
                  '<div class="relative">' +
                    '<span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">Rp</span>' +
                    '<input type="text" inputmode="numeric" pattern="[0-9]*" data-numeric-only="true" data-price-svc="' + esc(s.id) + '" value="' + s.price + '" class="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-mono text-sm font-bold text-ink outline-none focus:border-accent"/>' +
                  '</div>' +
                '</div>' +
              '</div>';
            }).join('') +
            '</div>' +
            '<div class="flex flex-wrap gap-2 pt-2">' +
              '<button type="button" id="adm-save-prices-btn" class="tap-target btn-tactile px-5 py-3 rounded-full bg-ink text-white text-xs font-bold">Simpan Harga Jasa</button>' +
              '<button type="button" id="adm-reset-prices-btn" class="tap-target btn-tactile px-5 py-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">Reset Default</button>' +
            '</div>' +
          '</div>';
        } else if (state.adminTab === 'payrules') {
          var prRules = getServicePayRules();
          el.innerHTML = '<div class="space-y-3">' +
            '<p class="text-xs text-slate-600">Atur metode pembayaran yang diizinkan dan kewajiban DP 30% untuk setiap layanan.</p>' +
            SERVICES.map(function (s) {
              var rl = prRules[s.id] || { methods: ['QRIS', 'DANA', 'COD', 'LATER'], require_dp: false };
              return '<div class="bg-white border border-slate-200 rounded-2xl p-4">' +
                '<div class="flex items-center justify-between gap-2 mb-3">' +
                  '<strong class="text-sm text-ink">' + esc(s.name) + '</strong>' +
                  '<label class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer"><input type="checkbox" data-rule-dp="' + s.id + '" ' + (rl.require_dp ? 'checked' : '') + ' class="w-4 h-4 accent-accent"/>Wajib DP 30%</label>' +
                '</div>' +
                '<div class="flex flex-wrap gap-2">' +
                  ALL_PAY_METHODS.map(function (m) {
                    var on = (rl.methods || []).indexOf(m.id) !== -1;
                    return '<label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ' + (on ? 'bg-accent-soft border-accent text-accent' : 'bg-paper border-slate-200 text-slate-500') + '">' +
                      '<input type="checkbox" data-rule-svc="' + s.id + '" data-rule-m="' + m.id + '" ' + (on ? 'checked' : '') + ' class="w-3.5 h-3.5 accent-accent"/>' + esc(m.short) + '</label>';
                  }).join('') +
                '</div></div>';
            }).join('') +
            '<button type="button" id="adm-save-rules-btn" class="px-5 py-3 rounded-full bg-ink text-white text-xs font-bold">Simpan Aturan Pembayaran</button>' +
          '</div>';
        } else if (state.adminTab === 'promos') {
          var pList = getPromos();
          el.innerHTML =
            '<div class="bg-white border border-slate-200 rounded-2xl p-5 mb-4 space-y-3">' +
              '<div class="font-bold text-sm">Buat Kode Voucher Baru</div>' +
              '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
                '<input id="adm-p-code" type="text" placeholder="Kode (mis. WEEKEND25)" class="uppercase font-mono px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
                '<select id="adm-p-type" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"><option value="PERCENT">Persen (%)</option><option value="FIXED">Nominal (Rp)</option></select>' +
                '<input id="adm-p-val" type="number" min="1" placeholder="Nilai diskon (mis. 15 atau 20000)" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
                '<input id="adm-p-min" type="number" min="0" value="0" placeholder="Minimal order (Rp)" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
                '<select id="adm-p-dur" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white">' +
                  '<option value="24h">Berlaku 24 jam</option>' +
                  '<option value="7d" selected>Berlaku 7 hari</option>' +
                  '<option value="30d">Berlaku 30 hari</option>' +
                '</select>' +
                '<input id="adm-p-limit" type="number" min="1" value="50" placeholder="Batas kuota pemakaian" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
              '</div>' +
              '<button type="button" id="adm-add-promo-btn" class="px-5 py-2.5 rounded-full bg-accent text-white text-xs font-bold">+ Tambah Voucher</button>' +
            '</div>' +
            '<div class="space-y-2.5">' +
              pList.map(function (p, i) {
                var valStr = p.discount_type === 'PERCENT' ? (p.discount_value + '%') : rupiah(p.discount_value);
                var rem = formatPromoRemaining(p.valid_until);
                return '<div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">' +
                  '<div><span class="font-mono font-bold text-sm text-ink">' + esc(p.code) + '</span> <span class="text-xs font-bold text-accent ml-1">-' + valStr + '</span>' +
                  '<div class="text-[11px] text-slate-500 mt-0.5">' + esc(rem) + ' · Terpakai ' + (p.used_count || 0) + '/' + (p.usage_limit || '∞') + ' · Min ' + rupiah(p.min_order_amount || 0) + '</div></div>' +
                  '<button type="button" data-del-promo="' + i + '" class="px-3 py-1.5 rounded-full bg-red-50 text-red-600 text-xs font-bold">Hapus</button>' +
                '</div>';
              }).join('') +
            '</div>';
        } else if (state.adminTab === 'slots') {
          var slots = getSlotsMap();
          var keys = Object.keys(slots).sort();
          el.innerHTML =
            '<div class="bg-white border border-slate-200 rounded-2xl p-5 mb-4">' +
              '<div class="font-bold text-sm mb-3">Atur Kuota / Tutup Tanggal</div>' +
              '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' +
                '<input id="adm-slot-date" type="date" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
                '<input id="adm-slot-cap" type="number" min="0" value="4" class="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" placeholder="Kapasitas"/>' +
                '<button type="button" id="adm-save-slot-btn" class="px-4 py-2.5 rounded-xl bg-ink text-white text-xs font-bold">Simpan Slot</button>' +
              '</div>' +
              '<p class="text-[11px] text-slate-500 mt-2">Isi kapasitas <strong>0</strong> untuk menutup tanggal tersebut.</p>' +
            '</div>' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-5">' +
              '<div class="font-bold text-sm mb-2">Daftar Slot Kustom</div>' +
              (keys.length ? keys.map(function (k) {
                var s = slots[k];
                return '<div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 text-xs"><div><strong class="font-mono">' + esc(k) + '</strong> · Terisi ' + s.booked + '/' + s.capacity + '</div><span class="font-bold ' + (s.is_available && s.booked < s.capacity ? 'text-emerald-700' : 'text-red-600') + '">' + (s.is_available && s.booked < s.capacity ? 'Tersedia' : 'Penuh') + '</span></div>';
              }).join('') : '<p class="text-xs text-slate-500">Semua tanggal menggunakan kapasitas default (4 slot/hari).</p>') +
            '</div>';
        } else if (state.adminTab === 'status') {
          var cur = lsGetStr('bk_status', 'available');
          var msgs = lsGet('bk_status_msg', {}) || {};
          el.innerHTML = '<div class="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">' +
            '<div class="grid grid-cols-2 gap-3">' +
              '<button type="button" data-set-st="available" class="p-4 rounded-2xl border-2 text-center ' + (cur === 'available' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200') + '"><div class="font-bold text-sm text-emerald-700">Tersedia</div></button>' +
              '<button type="button" data-set-st="busy" class="p-4 rounded-2xl border-2 text-center ' + (cur === 'busy' ? 'border-red-500 bg-red-50' : 'border-slate-200') + '"><div class="font-bold text-sm text-red-700">Sedang Sibuk</div></button>' +
            '</div>' +
            '<input id="adm-msg-av" type="text" value="' + esc(msgs.available || '') + '" placeholder="Pesan saat tersedia" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<input id="adm-msg-bz" type="text" value="' + esc(msgs.busy || '') + '" placeholder="Pesan saat sibuk" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<button type="button" id="adm-save-msg-btn" class="px-5 py-2.5 rounded-xl bg-ink text-white text-xs font-bold">Simpan Pesan</button>' +
          '</div>';
        } else if (state.adminTab === 'reviews') {
          var saved = lsGet('bk_reviews', []);
          var replies = lsGet('bk_replies', {}) || {};
          el.innerHTML = '<div class="space-y-3">' + getAllReviews().slice().reverse().map(function (r) {
            var rk = r.nama + '|' + String(r.teks || '').slice(0, 20);
            var idx = saved.findIndex(function (x) { return x.nama === r.nama && x.teks === r.teks; });
            return '<div class="bg-white border border-slate-200 rounded-2xl p-4">' +
              '<div class="flex justify-between mb-1"><strong class="text-sm">' + esc(r.nama) + '</strong><span class="text-xs font-bold text-amber-500">★ ' + esc(r.bintang) + '</span></div>' +
              '<p class="text-xs text-slate-600 mb-2">"' + esc(r.teks) + '"</p>' +
              '<div class="flex gap-2">' +
                '<input data-rep-inp="' + esc(rk) + '" type="text" value="' + esc(replies[rk] || '') + '" placeholder="Balasan BisaKok..." class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"/>' +
                '<button type="button" data-rep-save="' + esc(rk) + '" class="px-3 py-2 rounded-xl bg-ink text-white text-xs font-bold">Simpan</button>' +
                (!r.def && idx >= 0 ? '<button type="button" data-rv-del="' + idx + '" class="px-3 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-bold">Hapus</button>' : '') +
              '</div></div>';
          }).join('') + '</div>';
        } else if (state.adminTab === 'settings') {
          var cfg = getSettings();
          var feats = lsGet('bk_feats', { rv: true, mt: false }) || {};
          el.innerHTML = '<div class="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">' +
            '<input id="adm-set-wa" type="tel" inputmode="numeric" pattern="[0-9]*" data-numeric-only="true" value="' + esc(cfg.wa) + '" placeholder="Nomor WhatsApp" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<input id="adm-set-dana" type="text" value="' + esc(cfg.dana) + '" placeholder="Nomor DANA" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<input id="adm-set-brand" type="text" value="' + esc(cfg.brand) + '" placeholder="Nama Brand" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<div class="flex justify-between items-center text-xs font-bold pt-2"><span>Tampilkan form ulasan</span><input id="adm-feat-rv" type="checkbox" ' + (feats.rv !== false ? 'checked' : '') + ' class="w-4 h-4 accent-accent"/></div>' +
            '<div class="flex justify-between items-center text-xs font-bold"><span>Mode Maintenance</span><input id="adm-feat-mt" type="checkbox" ' + (feats.mt ? 'checked' : '') + ' class="w-4 h-4 accent-accent"/></div>' +
            '<div class="flex flex-wrap gap-2 pt-2">' +
              '<button type="button" id="adm-save-set-btn" class="px-5 py-2.5 rounded-xl bg-ink text-white text-xs font-bold">Simpan Pengaturan</button>' +
              '<button type="button" id="adm-export-btn" class="px-4 py-2.5 rounded-xl bg-slate-100 text-ink text-xs font-bold">Export JSON</button>' +
            '</div>' +
          '</div>' +
          '<div class="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 mt-4">' +
            '<div class="font-bold text-sm text-ink">Keamanan &amp; Ganti Password Admin</div>' +
            '<p class="text-[11px] text-slate-500">Password dienkripsi <strong>PBKDF2-SHA256 (120.000 iterasi + salt acak)</strong>. Sesi dikunci ke perangkat, otomatis keluar setelah 15 menit idle atau maksimal 2 jam.</p>' +
            '<input id="adm-cur-pass" type="password" placeholder="Password saat ini" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<input id="adm-new-pass" type="password" placeholder="Password baru (min. 10 karakter: A-Z, a-z, 0-9, simbol)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<input id="adm-cnf-pass" type="password" placeholder="Konfirmasi password baru" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/>' +
            '<button type="button" id="adm-change-pass-btn" class="px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-dark text-white text-xs font-bold">Perbarui Password</button>' +
          '</div>' +
          '<div class="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5 mt-4">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<div class="font-bold text-sm text-ink">Log Audit Keamanan (Terbaru)</div>' +
              '<button type="button" id="adm-clear-audit-btn" class="text-[11px] font-bold text-red-600 hover:underline">Bersihkan Log</button>' +
            '</div>' +
            '<div class="max-h-48 overflow-y-auto modal-scroll divide-y divide-slate-100 text-[11px]">' +
              (getAuditLogs().length ? getAuditLogs().slice(0, 20).map(function (lg) {
                var bad = lg.action.indexOf('FAIL') !== -1 || lg.action === 'LOCKOUT';
                return '<div class="py-1.5 flex items-center justify-between gap-2">' +
                  '<div><span class="font-mono font-bold ' + (bad ? 'text-red-600' : 'text-emerald-700') + '">' + esc(lg.action) + '</span> <span class="text-slate-600">' + esc(lg.detail) + '</span></div>' +
                  '<span class="text-slate-400 font-mono shrink-0">' + esc(String(lg.at || '').slice(5, 16).replace('T', ' ')) + '</span>' +
                '</div>';
              }).join('') : '<p class="text-slate-400 py-2">Belum ada aktivitas keamanan tercatat.</p>') +
            '</div>' +
          '</div>';
        }
      }

      /* ════ EVENTS ════ */
      function syncInputs() {
        var loc = document.getElementById('bk-location'), nt = document.getElementById('bk-notes');
        var nm = document.getElementById('bk-name'), ph = document.getElementById('bk-phone');
        var em = document.getElementById('bk-email'), pr = document.getElementById('bk-promo');
        if (loc) state.address = loc.value;
        if (nt) state.notes = nt.value;
        if (nm) state.name = nm.value;
        if (ph) state.whatsapp = ph.value;
        if (em) state.email = em.value;
        if (pr) state.promoInput = pr.value;
      }

      document.addEventListener('click', function (e) {
        var el;
        if ((el = e.target.closest('[data-action="open-booking"]'))) { openBooking(state.step === 5 ? 1 : state.step); return; }
        if ((el = e.target.closest('[data-action="open-tracking"]'))) { openTracking(''); return; }
        if ((el = e.target.closest('[data-copy]'))) { copyText(el.getAttribute('data-copy'), 'Disalin: ' + el.getAttribute('data-copy')); return; }
        if ((el = e.target.closest('[data-cat]'))) { state.category = el.getAttribute('data-cat'); renderCategories(); renderServices(); return; }
        if ((el = e.target.closest('[data-toggle-svc]'))) {
          var sid = el.getAttribute('data-toggle-svc');
          if (state.selectedIds[sid]) { delete state.selectedIds[sid]; showToast('Layanan dihapus'); }
          else { state.selectedIds[sid] = true; showToast('Ditambahkan ke pesanan', 'ok'); }
          renderServices(); return;
        }
        if ((el = e.target.closest('[data-modal-svc]'))) {
          var msid = el.getAttribute('data-modal-svc');
          if (state.selectedIds[msid]) delete state.selectedIds[msid]; else state.selectedIds[msid] = true;
          renderServices(); renderBookingStep(); return;
        }
        if ((el = e.target.closest('[data-dur]'))) { state.durationId = el.getAttribute('data-dur'); renderBookingStep(); return; }
        if ((el = e.target.closest('[data-addon]'))) {
          var aid = el.getAttribute('data-addon');
          if (state.selectedAddons[aid]) delete state.selectedAddons[aid]; else state.selectedAddons[aid] = true;
          renderBookingStep(); updateCartBars(); return;
        }
        if ((el = e.target.closest('[data-cal-date]'))) { state.date = el.getAttribute('data-cal-date'); renderBookingCalendar(); return; }
        if ((el = e.target.closest('[data-time]'))) { state.time = el.getAttribute('data-time'); renderBookingStep(); return; }
        if ((el = e.target.closest('[data-pay]'))) { state.paymentMethod = el.getAttribute('data-pay'); if (state.lastBooking) { state.lastBooking.payment.method = state.paymentMethod; saveBookings(getBookings().map(function(x){ return x.booking_id===state.lastBooking.booking_id ? state.lastBooking : x; })); } renderBookingStep(); return; }
        if ((el = e.target.closest('[data-pay-type]'))) { state.paymentType = el.getAttribute('data-pay-type'); if (state.lastBooking) { state.lastBooking.payment.type = state.paymentType; saveBookings(getBookings().map(function(x){ return x.booking_id===state.lastBooking.booking_id ? state.lastBooking : x; })); } renderBookingStep(); return; }
        if ((el = e.target.closest('[data-prev-step]'))) { syncInputs(); state.step = Number(el.getAttribute('data-prev-step')); renderBookingStep(); return; }
        if ((el = e.target.closest('[data-track-order]'))) { closeBooking(); openTracking(el.getAttribute('data-track-order')); return; }
        if ((el = e.target.closest('[data-sample-track]'))) { var stid = el.getAttribute('data-sample-track'); document.getElementById('track-input').value = stid; doTrack(stid); return; }
        if ((el = e.target.closest('[data-faq-toggle]'))) {
          var fi = el.getAttribute('data-faq-toggle');
          var ans = document.getElementById('faq-ans-' + fi);
          var ico = document.getElementById('faq-ico-' + fi);
          var open = !ans.classList.contains('hidden');
          ans.classList.toggle('hidden', open);
          ico.style.transform = open ? 'rotate(0deg)' : 'rotate(45deg)';
          return;
        }
        if ((el = e.target.closest('[data-rv-star]'))) { state.rvStar = Number(el.getAttribute('data-rv-star')); renderStarPicker(); return; }
        if ((el = e.target.closest('[data-admin-tab]'))) { state.adminTab = el.getAttribute('data-admin-tab'); showAdminDash(); return; }
        if ((el = e.target.closest('[data-adm-del]'))) {
          if (!requireAdminSession()) return;
          var did = el.getAttribute('data-adm-del');
          if (!window.confirm('Hapus pesanan ' + did + '? Tindakan ini tidak bisa dibatalkan.')) return;
          logAdminEvent('ORDER_DEL', 'Hapus ' + did);
          saveBookings(getBookings().filter(function (b) { return b.booking_id !== did; }));
          renderAdminBody(); showToast('Pesanan dihapus'); return;
        }
        if ((el = e.target.closest('[data-set-st]'))) { lsSetStr('bk_status', el.getAttribute('data-set-st')); applySiteConfig(); renderAdminBody(); showToast('Status diperbarui', 'ok'); return; }
        if ((el = e.target.closest('[data-rep-save]'))) {
          var rk = el.getAttribute('data-rep-save');
          var inp = document.querySelector('[data-rep-inp="' + CSS.escape(rk) + '"]');
          var reps = lsGet('bk_replies', {}) || {};
          reps[rk] = inp ? inp.value.trim() : '';
          if (!reps[rk]) delete reps[rk];
          lsSet('bk_replies', reps); renderReviews(); showToast('Balasan disimpan', 'ok'); return;
        }
        if ((el = e.target.closest('[data-del-promo]'))) { var plist = getPromos(); plist.splice(Number(el.getAttribute('data-del-promo')), 1); lsSet('bk_promos', plist); renderHomePromos(); renderAdminBody(); showToast('Voucher dihapus'); return; }
        if ((el = e.target.closest('[data-rv-del]'))) {
          var rlist = lsGet('bk_reviews', []); rlist.splice(Number(el.getAttribute('data-rv-del')), 1);
          lsSet('bk_reviews', rlist); renderReviews(); renderAdminBody(); showToast('Ulasan dihapus'); return;
        }

        if (e.target.closest('#next-step-1')) {
          if (!getSelectedServices().length) { showToast('Pilih minimal 1 layanan dulu.', 'err'); return; }
          state.step = 2; renderBookingStep();
        } else if (e.target.closest('#cal-prev-btn')) {
          syncInputs(); state.calMonth--; if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; } renderBookingCalendar();
        } else if (e.target.closest('#cal-next-btn')) {
          syncInputs(); state.calMonth++; if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; } renderBookingCalendar();
        } else if (e.target.closest('#next-step-2')) {
          syncInputs();
          var e2 = document.getElementById('step2-err');
          var missing2 = [];
          if (!state.date) missing2.push('Tanggal');
          if (!state.time) missing2.push('Slot Jam');
          if (!state.address.trim()) missing2.push('Alamat / Lokasi');
          if (missing2.length) {
            e2.textContent = 'Data wajib belum lengkap: ' + missing2.join(', ') + '.';
            e2.classList.remove('hidden');
            showToast('Lengkapi: ' + missing2.join(', '), 'err');
            var locInp = document.getElementById('bk-location');
            if (locInp && !state.address.trim()) locInp.classList.add('border-red-500', 'ring-2', 'ring-red-100');
            return;
          }
          state.step = 3; renderBookingStep();
        } else if (e.target.closest('#apply-promo-btn')) {
          syncInputs();
          var code = state.promoInput.trim().toUpperCase();
          var pr = getPromos().find(function (x) { return x.code === code; });
          if (!pr) { state.appliedPromo = ''; showToast('Kode voucher tidak ditemukan.', 'err'); }
          else if (!isPromoValid(pr)) { state.appliedPromo = ''; showToast('Kode voucher sudah kedaluwarsa atau kuota habis.', 'err'); }
          else if (calcPricing().items_subtotal < (pr.min_order_amount || 0)) { state.appliedPromo = ''; showToast('Minimal order ' + rupiah(pr.min_order_amount) + ' untuk kode ini.', 'err'); }
          else { state.appliedPromo = code; showToast('Voucher ' + code + ' aktif! ' + formatPromoRemaining(pr.valid_until), 'ok'); }
          renderBookingStep();
        } else if (e.target.closest('#remove-promo-btn')) {
          state.appliedPromo = ''; state.promoInput = ''; renderBookingStep();
        } else if (e.target.closest('#next-step-3')) {
          syncInputs();
          var e3 = document.getElementById('step3-err');
          var nmInp = document.getElementById('bk-name');
          var phInp = document.getElementById('bk-phone');
          if (nmInp) nmInp.classList.remove('border-red-500', 'ring-2', 'ring-red-100');
          if (phInp) phInp.classList.remove('border-red-500', 'ring-2', 'ring-red-100');
          var missing3 = [];
          if (state.name.trim().length < 2) { missing3.push('Nama lengkap (min. 2 huruf)'); if (nmInp) nmInp.classList.add('border-red-500', 'ring-2', 'ring-red-100'); }
          var dig = state.whatsapp.replace(/\D/g, '');
          if (!dig) { missing3.push('Nomor WhatsApp wajib diisi'); if (phInp) phInp.classList.add('border-red-500', 'ring-2', 'ring-red-100'); }
          else if (dig.length < 9 || dig.length > 15) { missing3.push('Nomor WhatsApp harus 9–15 digit angka'); if (phInp) phInp.classList.add('border-red-500', 'ring-2', 'ring-red-100'); }
          if (missing3.length) {
            e3.textContent = 'Periksa kembali: ' + missing3.join(' · ') + '.';
            e3.classList.remove('hidden');
            showToast(missing3[0], 'err');
            return;
          }

          // Create order FIRST with atomic slot lock, THEN open Tagihan Pembayaran (Step 4)
          var slots = getSlotsMap();
          var slot = slots[state.date] || { date: state.date, capacity: 4, booked: 0, is_available: true };
          if (!slot.is_available || slot.booked >= slot.capacity) {
            showToast('Maaf, slot tanggal ini baru saja penuh!', 'err');
            state.step = 2; renderBookingStep(); return;
          }
          slot.booked += 1;
          slot.is_available = slot.booked < slot.capacity;
          slots[state.date] = slot;
          lsSet('bk_schedule_slots', slots);

          var p = calcPricing();
          var allowed = getAllowedForBooking(p.svcs);
          var defaultMethod = allowed.methods[0] || 'QRIS';
          var defaultType = allowed.require_dp ? 'DP' : 'FULL';
          if (!allowed.require_dp && (defaultMethod === 'COD' || defaultMethod === 'LATER')) defaultType = 'LATER';

          // Increment promo used_count if applied
          if (state.appliedPromo) {
            var allPr = getPromos().map(function (x) {
              if (x.code === state.appliedPromo) x.used_count = (x.used_count || 0) + 1;
              return x;
            });
            lsSet('bk_promos', allPr);
          }

          var booking = {
            booking_id: generateInvoiceId(),
            customer: { name: state.name.trim(), whatsapp: state.whatsapp.trim(), email: state.email.trim(), address: state.address.trim(), notes: state.notes.trim(), reference_photo_url: state.refPhotoName },
            schedule: { date: state.date, time_slot: state.time },
            items: p.svcs.map(function (s) { return { id: s.id, name: s.name, price: s.price }; }),
            addons: p.addonList.map(function (a) { return { id: a.id, name: a.name, price: a.price }; }),
            duration_label: p.dur.label,
            pricing: { items_subtotal: p.items_subtotal, transport_fee: p.transport_fee, promo_code: state.appliedPromo, discount_amount: p.discount_amount, total_amount: p.total_amount, dp_amount: p.dp_amount },
            payment: { method: defaultMethod, type: defaultType, amount_paid: defaultType === 'DP' ? p.dp_amount : (defaultType === 'LATER' ? 0 : p.total_amount), proof_url: '', status: 'UNPAID' },
            order_status: 'pending',
            status_history: [{ status: 'pending', at: nowStamp() }],
            created_at: new Date().toISOString()
          };
          var all = getBookings(); all.unshift(booking); saveBookings(all);
          state.lastBooking = booking;
          state.paymentMethod = defaultMethod;
          state.paymentType = defaultType;
          state.selectedIds = {}; state.selectedAddons = {}; state.appliedPromo = ''; state.promoInput = ''; state.proofFileName = '';
          renderServices(); renderHomePromos();
          state.step = 4; renderBookingStep();
          showToast('Pesanan dibuat! Silakan selesaikan tagihan.', 'ok');
        } else if (e.target.closest('#submit-order-btn')) {
          var sbtn = e.target.closest('#submit-order-btn');
          sbtn.disabled = true;
          sbtn.innerHTML = '<span class="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span><span>Mengunci Slot...</span>';
          setTimeout(function () {
            // Atomic slot lock check (simulated runTransaction)
            var slots = getSlotsMap();
            var slot = slots[state.date] || { date: state.date, capacity: 4, booked: 0, is_available: true };
            if (!slot.is_available || slot.booked >= slot.capacity) {
              showToast('Maaf, slot tanggal ini baru saja penuh!', 'err');
              state.step = 2; renderBookingStep(); return;
            }
            slot.booked += 1;
            slot.is_available = slot.booked < slot.capacity;
            slots[state.date] = slot;
            lsSet('bk_schedule_slots', slots);

            var p = calcPricing();
            var booking = {
              booking_id: generateInvoiceId(),
              customer: { name: state.name.trim(), whatsapp: state.whatsapp.trim(), email: state.email.trim(), address: state.address.trim(), notes: state.notes.trim(), reference_photo_url: state.refPhotoName },
              schedule: { date: state.date, time_slot: state.time },
              items: p.svcs.map(function (s) { return { id: s.id, name: s.name, price: s.price }; }),
              addons: p.addonList.map(function (a) { return { id: a.id, name: a.name, price: a.price }; }),
              duration_label: p.dur.label,
              pricing: { items_subtotal: p.items_subtotal, transport_fee: p.transport_fee, promo_code: state.appliedPromo, discount_amount: p.discount_amount, total_amount: p.total_amount },
              payment: { method: state.paymentMethod, type: state.paymentType, amount_paid: state.paymentType === 'DP' ? p.dp_amount : p.total_amount, proof_url: state.proofFileName, status: state.proofFileName ? 'WAITING_VERIFICATION' : 'UNPAID' },
              order_status: 'pending',
              status_history: [{ status: 'pending', at: nowStamp() }],
              created_at: new Date().toISOString()
            };
            var all = getBookings(); all.unshift(booking); saveBookings(all);
            state.lastBooking = booking;
            state.selectedIds = {}; state.selectedAddons = {}; state.appliedPromo = ''; state.promoInput = '';
            state.step = 5;
            renderServices(); renderBookingStep();
            var fireConfetti = function () {
              if (window.confetti) {
                window.confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 }, colors: ['#C9440D', '#0F172A', '#10B981'] });
              }
            };
            if (window.confetti) {
              fireConfetti();
            } else {
              var cs = document.createElement('script');
              cs.src = 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js';
              cs.crossOrigin = 'anonymous';
              cs.async = true;
              cs.onload = fireConfetti;
              document.head.appendChild(cs);
            }
          }, 550);
        } else if (e.target.closest('#adm-clear-audit-btn')) {
          if (!requireAdminSession()) return;
          lsSet('bk_admin_audit', []);
          renderAdminBody(); showToast('Log audit dibersihkan', 'ok');
        } else if (e.target.closest('#adm-save-prices-btn')) {
          if (!requireAdminSession()) return;
          var nextPrices = {};
          var invalid = [];
          SERVICES.forEach(function (s) {
            var inp = document.querySelector('[data-price-svc="' + s.id + '"]');
            var raw = inp ? String(inp.value).replace(/\D/g, '') : '';
            var num = Number(raw);
            if (!num || num < 1000) {
              invalid.push(s.name);
              if (inp) inp.classList.add('border-red-500', 'ring-2', 'ring-red-100');
            } else {
              nextPrices[s.id] = num;
              if (inp) inp.classList.remove('border-red-500', 'ring-2', 'ring-red-100');
            }
          });
          if (invalid.length) {
            showToast('Masukkan harga valid (minimal Rp1.000) untuk: ' + invalid.join(', '), 'err');
            return;
          }
          saveServicePrices(nextPrices);
          logAdminEvent('PRICE_EDIT', 'Memperbarui harga layanan');
          applyServicePrices();
          renderServices();
          updateStickyBar();
          renderAdminBody();
          showToast('Harga jasa berhasil diperbarui!', 'ok');
        } else if (e.target.closest('#adm-reset-prices-btn')) {
          if (!requireAdminSession()) return;
          if (!window.confirm('Kembalikan semua harga jasa ke harga default?')) return;
          logAdminEvent('PRICE_RESET', 'Reset semua harga ke default');
          saveServicePrices({});
          applyServicePrices();
          renderServices();
          updateStickyBar();
          renderAdminBody();
          showToast('Semua harga jasa dikembalikan ke default.', 'ok');
        } else if (e.target.closest('#adm-save-rules-btn')) {
          var nextRules = {};
          SERVICES.forEach(function (s) {
            var dpEl = document.querySelector('[data-rule-dp="' + s.id + '"]');
            var ms = [];
            document.querySelectorAll('[data-rule-svc="' + s.id + '"]').forEach(function (cb) {
              if (cb.checked) ms.push(cb.getAttribute('data-rule-m'));
            });
            nextRules[s.id] = { methods: ms.length ? ms : ['QRIS', 'DANA'], require_dp: !!(dpEl && dpEl.checked) };
          });
          saveServicePayRules(nextRules);
          showToast('Aturan pembayaran per jasa disimpan!', 'ok');
        } else if (e.target.closest('#adm-add-promo-btn')) {
          var pc = document.getElementById('adm-p-code').value.trim().toUpperCase();
          var pt = document.getElementById('adm-p-type').value;
          var pv = Number(document.getElementById('adm-p-val').value);
          var pm = Number(document.getElementById('adm-p-min').value) || 0;
          var pd = document.getElementById('adm-p-dur').value;
          var pl = Number(document.getElementById('adm-p-limit').value) || 50;
          if (!pc || !pv || pv <= 0) { showToast('Isi kode & nilai diskon valid', 'err'); return; }
          var ms = pd === '24h' ? 86400000 : (pd === '7d' ? 7 * 86400000 : 30 * 86400000);
          var list = getPromos().filter(function (x) { return x.code !== pc; });
          list.unshift({
            code: pc, discount_type: pt, discount_value: pv,
            max_discount: pt === 'PERCENT' ? 50000 : pv,
            min_order_amount: pm, usage_limit: pl, used_count: 0,
            valid_until: new Date(Date.now() + ms).toISOString(), is_active: true
          });
          lsSet('bk_promos', list);
          renderHomePromos();
          renderAdminBody();
          showToast('Voucher ' + pc + ' ditambahkan!', 'ok');
        } else if (e.target.closest('#adm-save-slot-btn')) {
          var sd = document.getElementById('adm-slot-date').value;
          var cap = Number(document.getElementById('adm-slot-cap').value);
          if (!sd || isNaN(cap) || cap < 0) { showToast('Isi tanggal & kapasitas valid', 'err'); return; }
          var sm = getSlotsMap();
          var prev = sm[sd] || { date: sd, booked: 0 };
          sm[sd] = { date: sd, capacity: cap, booked: prev.booked, is_available: cap > prev.booked };
          lsSet('bk_schedule_slots', sm);
          renderAdminBody(); showToast('Slot harian diperbarui', 'ok');
        } else if (e.target.closest('#adm-save-msg-btn')) {
          lsSet('bk_status_msg', { available: document.getElementById('adm-msg-av').value.trim(), busy: document.getElementById('adm-msg-bz').value.trim() });
          applySiteConfig(); showToast('Pesan status disimpan', 'ok');
        } else if (e.target.closest('#adm-save-set-btn')) {
          lsSet('bk_settings', { wa: document.getElementById('adm-set-wa').value.trim(), dana: document.getElementById('adm-set-dana').value.trim(), brand: document.getElementById('adm-set-brand').value.trim() || 'BisaKok' });
          lsSet('bk_feats', { rv: document.getElementById('adm-feat-rv').checked, mt: document.getElementById('adm-feat-mt').checked });
          applySiteConfig(); showToast('Pengaturan disimpan', 'ok');
        } else if (e.target.closest('#adm-change-pass-btn')) {
          if (!requireAdminSession()) return;
          var cur = document.getElementById('adm-cur-pass').value;
          var np = document.getElementById('adm-new-pass').value;
          var cf = document.getElementById('adm-cnf-pass').value;
          if (!cur || !np || !cf) { showToast('Lengkapi semua kolom password', 'err'); return; }
          if (np.length < 10 || !/[A-Z]/.test(np) || !/[a-z]/.test(np) || !/[0-9]/.test(np) || !/[^A-Za-z0-9]/.test(np)) {
            showToast('Password baru min. 10 karakter (huruf besar, kecil, angka & simbol)', 'err'); return;
          }
          if (np !== cf) { showToast('Konfirmasi password tidak cocok', 'err'); return; }
          verifyAdminPassword(cur).then(function (ok) {
            if (!ok) {
              logAdminEvent('PASS_CHANGE_FAIL', 'Password lama tidak cocok');
              showToast('Password saat ini salah', 'err'); return;
            }
            savePbkdf2Password(np).then(function () {
              logAdminEvent('PASS_CHANGE_OK', 'Password diperbarui (PBKDF2 120k iterasi)');
              document.getElementById('adm-cur-pass').value = '';
              document.getElementById('adm-new-pass').value = '';
              document.getElementById('adm-cnf-pass').value = '';
              renderAdminBody();
              showToast('Password admin diperbarui dengan enkripsi PBKDF2!', 'ok');
            });
          });
        } else if (e.target.closest('#adm-export-btn')) {
          if (!requireAdminSession()) return;
          logAdminEvent('DATA_EXPORT', 'Ekspor JSON');
          var dump = { categories: CATEGORIES, services: SERVICES, schedule_slots: getSlotsMap(), promos: getPromos(), bookings: getBookings() };
          var blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
          var u = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = u; a.download = 'bisakok-data.json'; a.click(); URL.revokeObjectURL(u);
          showToast('JSON berhasil diekspor', 'ok');
        }
      });

      document.addEventListener('change', function (e) {
        if (e.target.id === 'bk-proof' && e.target.files && e.target.files[0]) {
          state.proofFileName = e.target.files[0].name; renderBookingStep();
        }
        if (e.target.id === 'bk-photo' && e.target.files && e.target.files[0]) {
          state.refPhotoName = e.target.files[0].name; renderBookingStep();
        }
        if (e.target.hasAttribute && e.target.hasAttribute('data-adm-status')) {
          var bid = e.target.getAttribute('data-adm-status');
          var nst = e.target.value;
          saveBookings(getBookings().map(function (b) {
            if (b.booking_id === bid) {
              b.order_status = nst;
              b.status_history = (b.status_history || []).concat([{ status: nst, at: nowStamp() }]);
            }
            return b;
          }));
          renderAdminBody(); showToast('Status pesanan diperbarui', 'ok');
        }
      });

      document.getElementById('quick-search').addEventListener('input', function (e) { state.search = e.target.value; renderServices(); });
      document.getElementById('sort-select').addEventListener('change', function (e) { state.sort = e.target.value; renderServices(); });
      document.getElementById('reset-filter-btn').addEventListener('click', function () { state.search = ''; state.category = 'all'; document.getElementById('quick-search').value = ''; renderCategories(); renderServices(); });
      document.getElementById('ann-close-btn').addEventListener('click', function () { document.getElementById('ann-bar').classList.add('hidden'); });
      document.getElementById('share-link-btn').addEventListener('click', function () { copyText(window.location.href, 'Link berhasil disalin'); });
      document.getElementById('close-booking-btn').addEventListener('click', closeBooking);
      document.getElementById('close-tracking-btn').addEventListener('click', closeTracking);
      document.getElementById('close-admin-btn').addEventListener('click', closeAdmin);
      document.getElementById('tracking-form').addEventListener('submit', function (e) { e.preventDefault(); doTrack(document.getElementById('track-input').value); });

      document.getElementById('toggle-review-form-btn').addEventListener('click', function () { document.getElementById('review-form-wrap').classList.toggle('hidden'); renderStarPicker(); });
      document.getElementById('close-review-form-btn').addEventListener('click', function () { document.getElementById('review-form-wrap').classList.add('hidden'); });
      document.getElementById('rv-submit-btn').addEventListener('click', function () {
        var nm = document.getElementById('rv-nama').value.trim(), ly = document.getElementById('rv-layanan').value.trim(), tx = document.getElementById('rv-teks').value.trim();
        var err = document.getElementById('rv-err');
        if (!state.rvStar || !nm || !ly || !tx) { err.textContent = 'Pilih bintang dan lengkapi semua kolom.'; err.classList.remove('hidden'); return; }
        err.classList.add('hidden');
        var list = lsGet('bk_reviews', []); list.push({ nama: nm, layanan: ly, bintang: state.rvStar, teks: tx }); lsSet('bk_reviews', list);
        document.getElementById('rv-nama').value = ''; document.getElementById('rv-layanan').value = ''; document.getElementById('rv-teks').value = '';
        state.rvStar = 0; document.getElementById('review-form-wrap').classList.add('hidden'); renderReviews(); showToast('Ulasan terkirim!', 'ok');
      });

      document.getElementById('admin-pw-toggle').addEventListener('click', function () {
        var inp = document.getElementById('admin-pass-inp'); inp.type = inp.type === 'password' ? 'text' : 'password';
      });
      var DEFAULT_ADMIN_HASH = '14a0aa922226a45275d06a5df9174515a50f9137cd6741e88e5b6dbf33a82367';
      var PBKDF2_ITERS = 120000;
      var MAX_ATTEMPTS = 5;
      var BASE_LOCKOUT_MS = 60 * 1000;
      var SESSION_TIMEOUT_MS = 15 * 60 * 1000;
      var SESSION_MAX_MS = 2 * 60 * 60 * 1000;
      var lockTimer = null;
      var idleTimer = null;

      function bufToHex(buf) {
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }
      function hexToBuf(hex) {
        var bytes = new Uint8Array(hex.length / 2);
        for (var i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
        return bytes;
      }
      function randomHex(byteLen) {
        var arr = new Uint8Array(byteLen || 16);
        if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
        else { for (var i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256); }
        return bufToHex(arr);
      }
      function timingSafeEqual(a, b) {
        if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
        var diff = 0;
        for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
        return diff === 0;
      }
      function sha256Hex(str) {
        if (window.crypto && window.crypto.subtle && window.TextEncoder) {
          return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)).then(bufToHex);
        }
        return Promise.resolve('');
      }
      function pbkdf2Hex(password, saltHex, iterations) {
        if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) return sha256Hex(password + ':' + saltHex);
        var enc = new TextEncoder();
        return window.crypto.subtle.importKey('raw', enc.encode(password), { name: 'PBKDF2' }, false, ['deriveBits'])
          .then(function (key) {
            return window.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: hexToBuf(saltHex), iterations: iterations || PBKDF2_ITERS, hash: 'SHA-256' }, key, 256);
          })
          .then(bufToHex);
      }
      function getAuthRecord() {
        return lsGet('bk_admin_auth', null);
      }
      function savePbkdf2Password(password) {
        var salt = randomHex(16);
        return pbkdf2Hex(password, salt, PBKDF2_ITERS).then(function (hash) {
          lsSet('bk_admin_auth', { algo: 'PBKDF2-SHA256', iterations: PBKDF2_ITERS, salt: salt, hash: hash, updatedAt: new Date().toISOString() });
          try { localStorage.removeItem('bk_admin_pass_hash'); localStorage.removeItem('bk_admin_pass'); } catch (e) {}
          return true;
        });
      }
      function verifyAdminPassword(password) {
        var rec = getAuthRecord();
        if (rec && rec.algo === 'PBKDF2-SHA256' && rec.salt && rec.hash) {
          return pbkdf2Hex(password, rec.salt, rec.iterations || PBKDF2_ITERS).then(function (derived) {
            return timingSafeEqual(derived, rec.hash);
          });
        }
        var legacyHash = lsGetStr('bk_admin_pass_hash', DEFAULT_ADMIN_HASH);
        return sha256Hex(password).then(function (digest) {
          var ok = timingSafeEqual(digest, legacyHash);
          if (ok) { return savePbkdf2Password(password).then(function () { return true; }); }
          return false;
        });
      }
      function getAuditLogs() {
        return lsGet('bk_admin_audit', []) || [];
      }
      function logAdminEvent(action, detail) {
        var logs = getAuditLogs();
        logs.unshift({ at: new Date().toISOString(), action: String(action || ''), detail: String(detail || '').slice(0, 120) });
        lsSet('bk_admin_audit', logs.slice(0, 50));
      }
      function clientFingerprint() {
        return sha256Hex(String(navigator.userAgent || '') + '|' + String(navigator.language || '') + '|' + String(screen.width || 0));
      }
      function createAdminSession() {
        return clientFingerprint().then(function (fp) {
          var now = Date.now();
          var sess = { token: randomHex(24), createdAt: now, lastActive: now, fp: fp };
          try { sessionStorage.setItem('bk_admin_session', JSON.stringify(sess)); } catch (e) {}
          state.adminLoggedIn = true;
          resetIdleTimer();
        });
      }
      function isSessionValidSync() {
        if (!state.adminLoggedIn) return false;
        try {
          var raw = sessionStorage.getItem('bk_admin_session');
          if (!raw) return false;
          var s = JSON.parse(raw);
          var now = Date.now();
          if (!s || !s.token || s.token.length < 32) return false;
          if (now - s.lastActive > SESSION_TIMEOUT_MS) return false;
          if (now - s.createdAt > SESSION_MAX_MS) return false;
          return true;
        } catch (e) { return false; }
      }
      function requireAdminSession() {
        if (!isSessionValidSync()) {
          doLogout('Sesi admin tidak valid atau sudah berakhir. Silakan login ulang.');
          return false;
        }
        touchSession();
        return true;
      }
      function touchSession() {
        try {
          var raw = sessionStorage.getItem('bk_admin_session');
          if (!raw) return;
          var s = JSON.parse(raw);
          if (s && s.token) {
            s.lastActive = Date.now();
            sessionStorage.setItem('bk_admin_session', JSON.stringify(s));
          }
        } catch (e) {}
      }
      function getLockState() {
        return lsGet('bk_admin_lock', { attempts: 0, lockedUntil: 0, lockCount: 0 }) || { attempts: 0, lockedUntil: 0, lockCount: 0 };
      }
      function updateLockUI() {
        var ls = getLockState();
        var btn = document.getElementById('admin-login-btn');
        var msg = document.getElementById('admin-lock-msg');
        var now = Date.now();
        if (ls.lockedUntil && ls.lockedUntil > now) {
          var secs = Math.ceil((ls.lockedUntil - now) / 1000);
          btn.disabled = true;
          msg.textContent = 'Akses terkunci sementara karena percobaan gagal berulang. Coba lagi dalam ' + secs + ' detik.';
          msg.classList.remove('hidden');
          clearTimeout(lockTimer);
          lockTimer = setTimeout(updateLockUI, 1000);
          return true;
        } else {
          btn.disabled = false;
          msg.classList.add('hidden');
          if (ls.lockedUntil && ls.lockedUntil <= now) {
            lsSet('bk_admin_lock', { attempts: 0, lockedUntil: 0, lockCount: ls.lockCount || 0 });
          }
          return false;
        }
      }
      function resetIdleTimer() {
        clearTimeout(idleTimer);
        if (!state.adminLoggedIn) return;
        touchSession();
        idleTimer = setTimeout(function () {
          doLogout('Sesi berakhir otomatis karena 15 menit tidak ada aktivitas.');
        }, SESSION_TIMEOUT_MS);
      }
      function doLogout(reason) {
        if (state.adminLoggedIn) logAdminEvent('LOGOUT', reason ? 'Otomatis' : 'Manual');
        state.adminLoggedIn = false;
        clearTimeout(idleTimer);
        try { sessionStorage.removeItem('bk_admin_session'); } catch (e) {}
        document.getElementById('admin-login-view').classList.remove('hidden');
        document.getElementById('admin-dash-view').classList.add('hidden');
        document.getElementById('admin-logout-btn').classList.add('hidden');
        applySiteConfig();
        if (reason) showToast(reason, 'err');
      }
      function doLogin() {
        if (updateLockUI()) return;
        var val = document.getElementById('admin-pass-inp').value;
        var err = document.getElementById('admin-login-err');
        var btn = document.getElementById('admin-login-btn');
        if (!val) {
          err.textContent = 'Masukkan password terlebih dahulu.';
          err.classList.remove('hidden');
          return;
        }
        btn.disabled = true;
        verifyAdminPassword(val).then(function (ok) {
          btn.disabled = false;
          if (ok) {
            lsSet('bk_admin_lock', { attempts: 0, lockedUntil: 0, lockCount: 0 });
            logAdminEvent('LOGIN_OK', 'Autentikasi PBKDF2 berhasil');
            err.classList.add('hidden');
            document.getElementById('admin-pass-inp').value = '';
            createAdminSession().then(function () {
              applySiteConfig();
              showAdminDash();
            });
          } else {
            var ls = getLockState();
            ls.attempts = (ls.attempts || 0) + 1;
            logAdminEvent('LOGIN_FAIL', 'Percobaan gagal ke-' + ls.attempts);
            if (ls.attempts >= MAX_ATTEMPTS) {
              ls.lockCount = (ls.lockCount || 0) + 1;
              var mult = ls.lockCount === 1 ? 1 : (ls.lockCount === 2 ? 5 : 15);
              ls.lockedUntil = Date.now() + (BASE_LOCKOUT_MS * mult);
              logAdminEvent('LOCKOUT', 'Terkunci ' + (mult) + ' menit');
              err.classList.add('hidden');
            } else {
              err.textContent = 'Password salah (' + ls.attempts + '/' + MAX_ATTEMPTS + ' percobaan).';
              err.classList.remove('hidden');
            }
            lsSet('bk_admin_lock', ls);
            document.getElementById('admin-pass-inp').value = '';
            updateLockUI();
          }
        });
      }
      document.getElementById('admin-login-btn').addEventListener('click', doLogin);
      document.getElementById('admin-pass-inp').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
      var forgotBtn = document.getElementById('admin-forgot-btn');
      var forgotPanel = document.getElementById('admin-forgot-panel');
      var forgotBackBtn = document.getElementById('admin-forgot-back-btn');
      var copyResetBtn = document.getElementById('admin-copy-reset-btn');
      if (forgotBtn && forgotPanel) {
        forgotBtn.addEventListener('click', function () {
          var isHidden = forgotPanel.classList.contains('hidden');
          forgotPanel.classList.toggle('hidden', !isHidden);
          var waForgot = document.getElementById('admin-forgot-wa-link');
          if (waForgot) {
            var num = waDigits(getSettings().wa || DEFAULT_WA);
            waForgot.href = 'https://wa.me/' + num + '?text=' + encodeURIComponent('Halo Admin BisaKok, saya meminta bantuan reset sandi panel admin.');
          }
          if (isHidden) logAdminEvent('FORGOT_PW_OPEN', 'Membuka panduan pemulihan sandi');
          if (window.lucide && window.lucide.createIcons) window.lucide.createIcons();
        });
      }
      if (forgotBackBtn && forgotPanel) {
        forgotBackBtn.addEventListener('click', function () {
          forgotPanel.classList.add('hidden');
        });
      }
      if (copyResetBtn) {
        copyResetBtn.addEventListener('click', function () {
          var cmdEl = document.getElementById('admin-reset-cmd');
          var text = cmdEl ? cmdEl.textContent : '';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              showToast('Perintah reset disalin', 'ok');
            }).catch(function () {
              showToast('Gagal menyalin, salin manual dari kotak', 'err');
            });
          } else {
            showToast('Salin perintah manual dari kotak', 'info');
          }
        });
      }
      document.getElementById('admin-logout-btn').addEventListener('click', function () { doLogout(''); });
      ['click', 'keydown'].forEach(function (ev) {
        document.getElementById('admin-modal').addEventListener(ev, function () {
          if (state.adminLoggedIn) resetIdleTimer();
        });
      });
      function checkAdminHash() {
        if (window.location.hash === '#admin') {
          openAdmin();
          updateLockUI();
        }
      }
      window.addEventListener('hashchange', checkAdminHash);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeBooking(); closeTracking(); closeAdmin(); } });

      function refreshIcons() { if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons(); }

      try {
        var rawSess = sessionStorage.getItem('bk_admin_session');
        if (rawSess) {
          var sObj = JSON.parse(rawSess);
          var nowTs = Date.now();
          if (sObj && sObj.token && sObj.token.length >= 32 && (nowTs - sObj.lastActive < SESSION_TIMEOUT_MS) && (nowTs - sObj.createdAt < SESSION_MAX_MS)) {
            clientFingerprint().then(function (fp) {
              if (timingSafeEqual(fp, sObj.fp)) {
                state.adminLoggedIn = true;
                resetIdleTimer();
              } else {
                sessionStorage.removeItem('bk_admin_session');
              }
            });
          } else {
            sessionStorage.removeItem('bk_admin_session');
          }
        }
      } catch (e) {}
      applySiteConfig();
      renderHomePromos();
      renderCategories();
      renderServices();
      renderReviews();
      renderFaqs();
      refreshIcons();
      checkAdminHash();

      /* ════ SKELETON SCREEN ON FILTER/SORT ════ */
      function showSkeletonServices(cb) {
        var grid = document.getElementById('services-grid');
        var skel = '';
        for (var i = 0; i < 4; i++) {
          skel += '<div class="bg-white rounded-[28px] overflow-hidden p-4 space-y-3 shadow-soft">' +
            '<div class="skeleton rounded-2xl aspect-[4/3] w-full"></div>' +
            '<div class="skeleton h-5 w-2/3 rounded-full"></div>' +
            '<div class="skeleton h-3 w-full rounded-full"></div>' +
            '<div class="skeleton h-3 w-4/5 rounded-full"></div>' +
            '<div class="flex justify-between items-center pt-2">' +
              '<div class="skeleton h-5 w-20 rounded-full"></div>' +
              '<div class="skeleton h-9 w-24 rounded-full"></div>' +
            '</div></div>';
        }
        grid.innerHTML = skel;
        setTimeout(function () {
          cb();
          if (window.gsap) {
            window.gsap.fromTo('.svc-anim-card',
              { opacity: 0, y: 22, scale: 0.97 },
              { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.055, ease: 'power3.out', clearProps: 'transform' }
            );
          }
        }, 280);
      }

      // Enhance category & sort triggers with skeleton transition
      var oldCatHandler = document.getElementById('hero-cat-pills');
      oldCatHandler.addEventListener('click', function (e) {
        if (e.target.closest('[data-cat]')) {
          showSkeletonServices(renderServices);
        }
      }, true);
      document.getElementById('sort-select').addEventListener('change', function () {
        showSkeletonServices(renderServices);
      });

      /* ════ MATERIAL YOU RIPPLE MICRO-INTERACTION ════ */
      document.addEventListener('pointerdown', function (e) {
        var btn = e.target.closest('.m3-ripple, .btn-tactile');
        if (!btn) return;
        var rect = btn.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height);
        var wave = document.createElement('span');
        wave.className = 'm3-ripple-wave';
        wave.style.width = wave.style.height = size + 'px';
        wave.style.left = (e.clientX - rect.left - size / 2) + 'px';
        wave.style.top = (e.clientY - rect.top - size / 2) + 'px';
        if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
        btn.style.overflow = 'hidden';
        btn.appendChild(wave);
        setTimeout(function () { if (wave.parentNode) wave.parentNode.removeChild(wave); }, 600);
      });

      /* ════ LENIS SMOOTH SCROLL + GSAP SCROLLTRIGGER ════ */
      var initLenis = function () {
        if (!window.Lenis || lenis) return;
        lenis = new window.Lenis({
          lerp: 0.085,
          smoothWheel: true,
          wheelMultiplier: 0.95
        });
        lenis.on('scroll', function () {
          if (window.ScrollTrigger) window.ScrollTrigger.update();
          var docH = document.documentElement.scrollHeight - window.innerHeight;
          var pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
          var bar = document.getElementById('scroll-progress');
          if (bar) bar.style.width = pct + '%';
        });
        function raf(time) {
          lenis.raf(time);
          requestAnimationFrame(raf);
        }
        requestAnimationFrame(raf);

        // Smooth anchor links with Lenis
        document.querySelectorAll('a[href^="#"]').forEach(function (a) {
          a.addEventListener('click', function (ev) {
            var id = a.getAttribute('href');
            if (id && id.length > 1) {
              var target = document.querySelector(id);
              if (target) {
                ev.preventDefault();
                lenis.scrollTo(target, { offset: -70, duration: 1.05 });
              }
            }
          });
        });
      };
      if (document.readyState === 'complete') {
        requestAnimationFrame(initLenis);
      } else {
        window.addEventListener('load', function () { requestAnimationFrame(initLenis); }, { once: true });
      }

      // Lenis pause/resume is handled inside lockPageScroll() / unlockPageScroll() above.

      /* ════ GSAP WORD-BY-WORD REVEAL & SLIDE TRANSITIONS ════ */
      if (window.gsap && window.ScrollTrigger) {
        window.gsap.registerPlugin(window.ScrollTrigger);

        // Split headings into words while preserving colored spans
        document.querySelectorAll('.word-reveal').forEach(function (el) {
          var walk = function (node) {
            var children = Array.prototype.slice.call(node.childNodes);
            children.forEach(function (child) {
              if (child.nodeType === 3) {
                var txt = child.nodeValue;
                if (!txt || !txt.trim()) return;
                var frag = document.createDocumentFragment();
                txt.split(/(\s+)/).forEach(function (part) {
                  if (!part) return;
                  if (/^\s+$/.test(part)) {
                    frag.appendChild(document.createTextNode(' '));
                  } else {
                    var outer = document.createElement('span');
                    outer.className = 'w-wrap';
                    var inner = document.createElement('span');
                    inner.className = 'w-inner';
                    inner.textContent = part;
                    outer.appendChild(inner);
                    frag.appendChild(outer);
                  }
                });
                child.parentNode.replaceChild(frag, child);
              } else if (child.nodeType === 1 && child.tagName !== 'BR') {
                walk(child);
              }
            });
          };
          walk(el);

          var words = el.querySelectorAll('.w-inner');
          window.gsap.fromTo(words,
            { yPercent: 110, opacity: 0 },
            {
              yPercent: 0, opacity: 1,
              duration: 0.72, stagger: 0.055, ease: 'power3.out',
              scrollTrigger: {
                trigger: el,
                start: 'top 86%',
                toggleActions: 'play none none reverse'
              }
            }
          );
        });

        // Smooth entrance/exit transition for each tonal slide
        document.querySelectorAll('.slide-section').forEach(function (sec, idx) {
          if (idx === 0) return;
          window.gsap.fromTo(sec,
            { opacity: 0.85, y: 28 },
            {
              opacity: 1, y: 0,
              duration: 0.8, ease: 'power2.out',
              scrollTrigger: {
                trigger: sec,
                start: 'top 90%',
                toggleActions: 'play none none reverse'
              }
            }
          );
        });

        // Initial service cards subtle lift reveal (stays visible for fast paint)
        window.gsap.fromTo('.svc-anim-card',
          { y: 16 },
          {
            y: 0,
            duration: 0.45, stagger: 0.05, ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: '#services-grid',
              start: 'top 92%',
              toggleActions: 'play none none none'
            }
          }
        );
      }
    })();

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
    if (el.id === 'bk-phone') state.whatsapp = cleaned;
  });
