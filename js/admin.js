(function () {
  'use strict';
  var state = { adminLoggedIn: false, adminTab: 'bookings', slotDate: new Date().toISOString().slice(0, 10) };
  var fbUnsubBookings = null;
  var fbUnsubSlots = null;

  function playOrderChime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var notes = [587.33, 880];
      notes.forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 0.38);
      });
    } catch (e) {}
  }

  function notifyNewOrder(b) {
    var cname = (b && b.customer && b.customer.name) || 'Pelanggan';
    var items = (b && Array.isArray(b.items)) ? b.items.map(function (i) { return i.name; }).join(', ') : 'Layanan';
    var date = (b && b.schedule && b.schedule.date) || '-';
    var time = (b && b.schedule && b.schedule.time_slot) || '-';
    var total = rupiah((b && b.pricing && b.pricing.total_amount) || 0);
    var msg = 'Pesanan baru: ' + cname + ' · ' + items + ' (' + date + ' ' + time + ') · ' + total;
    playOrderChime();
    showToast(msg, 'ok');
    var bn = document.getElementById('admin-new-order-banner');
    var bt = document.getElementById('admin-new-order-txt');
    if (bn && bt) { bt.textContent = msg; bn.classList.remove('hidden'); }
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Pesanan Baru — BisaKok', {
          body: cname + ' · ' + items + ' · ' + date + ' jam ' + time + ' · ' + total,
          icon: 'assets/images/logo-bisakok.png'
        });
      } catch (e) {}
    }
  }

  function setLivePill(online) {
    var dot = document.getElementById('fb-live-dot');
    var txt = document.getElementById('fb-live-txt');
    var pill = document.getElementById('fb-live-pill');
    if (!dot || !txt || !pill) return;
    if (online) {
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold';
      dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500 pulse-dot';
      txt.textContent = 'Firebase Live';
    } else {
      pill.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold';
      dot.className = 'w-1.5 h-1.5 rounded-full bg-slate-400';
      txt.textContent = 'Lokal';
    }
  }

  function startAdminRealtime() {
    if (!window.BK_FB || !window.BK_FB.ready) { setLivePill(false); return; }
    setLivePill(true);
    if (!fbUnsubBookings && window.BK_FB.listenBookings) {
      fbUnsubBookings = window.BK_FB.listenBookings(function (list, added, isInitial) {
        if (Array.isArray(list)) saveBookings(list);
        if (!isInitial && added && added.length) {
          added.forEach(notifyNewOrder);
        }
        if (state.adminLoggedIn && state.adminTab === 'bookings') renderAdminBody();
      }, function () {
        setLivePill(false);
      });
    }
    if (!fbUnsubSlots && window.BK_FB.listenSlots) {
      fbUnsubSlots = window.BK_FB.listenSlots(function (map) {
        lsSet('bk_schedule_slots', map);
        if (state.adminLoggedIn && state.adminTab === 'slots') renderAdminBody();
      });
    }
  }

  function stopAdminRealtime() {
    if (fbUnsubBookings) { try { fbUnsubBookings(); } catch (e) {} fbUnsubBookings = null; }
    if (fbUnsubSlots) { try { fbUnsubSlots(); } catch (e) {} fbUnsubSlots = null; }
    setLivePill(false);
  }
  function applySiteConfig() {
    var cfg = getSettings();
    var hb = document.getElementById('header-brand');
    if (hb) { var b = cfg.brand || 'BisaKok'; hb.innerHTML = esc(b.slice(0, 4)) + '<span class="text-accent">' + esc(b.slice(4)) + '</span>'; }
  }
  function renderHomePromos() {}
  function renderServices() {}
  function renderReviews() {}
  function updateStickyBar() {}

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

      function showAdminDash() {
        document.getElementById('admin-login-view').classList.add('hidden');
        document.getElementById('admin-dash-view').classList.remove('hidden');
        document.getElementById('admin-logout-btn').classList.remove('hidden');
        var nb = document.getElementById('admin-notif-btn'); if (nb) nb.classList.remove('hidden');
        startAdminRealtime();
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
          var curDate = state.slotDate || new Date().toISOString().slice(0, 10);
          var curSlot = slots[curDate] || { date: curDate, capacity: 4, booked: 0, blocked_hours: [], is_available: true };
          var blk = Array.isArray(curSlot.blocked_hours) ? curSlot.blocked_hours : [];
          el.innerHTML =
            '<div class="bg-white border border-slate-200 rounded-2xl p-5 mb-4 space-y-4">' +
              '<div>' +
                '<div class="font-bold text-sm text-ink">Tandai Hari &amp; Jam yang Sudah Terisi</div>' +
                '<p class="text-[11px] text-slate-600 mt-0.5">Klik jam untuk menandai <strong>Terisi / Tutup</strong> (merah) atau <strong>Tersedia</strong> (hijau). Perubahan langsung sinkron ke halaman pemesanan pelanggan via Firebase.</p>' +
              '</div>' +
              '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">' +
                '<div><label class="block text-[11px] font-bold text-slate-600 mb-1">Tanggal</label><input id="adm-slot-date" type="date" value="' + esc(curDate) + '" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"/></div>' +
                '<div><label class="block text-[11px] font-bold text-slate-600 mb-1">Kapasitas Harian (0 = Tutup)</label><input id="adm-slot-cap" type="number" min="0" value="' + (typeof curSlot.capacity === 'number' ? curSlot.capacity : 4) + '" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm" placeholder="Kapasitas"/></div>' +
                '<div class="flex items-end"><button type="button" id="adm-save-slot-btn" class="w-full px-4 py-2.5 rounded-xl bg-ink hover:bg-slate-800 text-white text-xs font-bold">Simpan Kuota</button></div>' +
              '</div>' +
              '<div>' +
                '<div class="flex items-center justify-between gap-2 mb-2">' +
                  '<span class="text-xs font-bold text-slate-700">Status Jam · <span class="font-mono">' + esc(curDate) + '</span></span>' +
                  '<div class="flex gap-1.5">' +
                    '<button type="button" id="adm-block-all-btn" class="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold">Tutup Seharian</button>' +
                    '<button type="button" id="adm-open-all-btn" class="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold">Buka Semua</button>' +
                  '</div>' +
                '</div>' +
                '<div class="grid grid-cols-4 sm:grid-cols-7 gap-2">' +
                  TIME_SLOTS.map(function (t) {
                    var isClosed = blk.indexOf(t) !== -1;
                    return '<button type="button" data-toggle-hour="' + t + '" class="tap-target py-2.5 rounded-xl border font-mono text-xs font-bold transition ' +
                      (isClosed ? 'bg-red-50 border-red-300 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100') + '">' +
                      t + '<span class="block font-sans text-[10px] font-semibold mt-0.5">' + (isClosed ? 'Terisi' : 'Buka') + '</span></button>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="bg-white border border-slate-200 rounded-2xl p-5">' +
              '<div class="font-bold text-sm mb-2">Daftar Jadwal Tersimpan</div>' +
              (keys.length ? keys.map(function (k) {
                var s = slots[k];
                var bh = Array.isArray(s.blocked_hours) ? s.blocked_hours : [];
                var full = !(s.is_available && s.booked < s.capacity) || bh.length >= TIME_SLOTS.length;
                return '<div class="flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 last:border-0 text-xs">' +
                  '<div><button type="button" data-pick-adm-date="' + esc(k) + '" class="font-mono font-bold text-accent-dark hover:underline">' + esc(k) + '</button> · Terisi ' + s.booked + '/' + s.capacity +
                  (bh.length ? ' · <span class="text-red-600 font-medium">Jam ditutup: ' + esc(bh.join(', ')) + '</span>' : '') + '</div>' +
                  '<span class="font-bold ' + (full ? 'text-red-600' : 'text-emerald-700') + '">' + (full ? 'Penuh' : 'Tersedia') + '</span></div>';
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


  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-copy]'))) { copyText(el.getAttribute('data-copy'), 'Disalin: ' + el.getAttribute('data-copy')); return; }
        if ((el = e.target.closest('[data-admin-tab]'))) { state.adminTab = el.getAttribute('data-admin-tab'); showAdminDash(); return; }
        if ((el = e.target.closest('[data-adm-del]'))) {
          if (!requireAdminSession()) return;
          var did = el.getAttribute('data-adm-del');
          if (!window.confirm('Hapus pesanan ' + did + '? Tindakan ini tidak bisa dibatalkan.')) return;
          logAdminEvent('ORDER_DEL', 'Hapus ' + did);
          saveBookings(getBookings().filter(function (b) { return b.booking_id !== did; }));
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.deleteBooking(did);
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


        if (e.target.closest('#adm-clear-audit-btn')) {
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
        } else if (e.target.closest('[data-toggle-hour]')) {
          if (!requireAdminSession()) return;
          var hr = e.target.closest('[data-toggle-hour]').getAttribute('data-toggle-hour');
          var sdT = (document.getElementById('adm-slot-date') && document.getElementById('adm-slot-date').value) || state.slotDate;
          if (!sdT) return;
          state.slotDate = sdT;
          var smT = getSlotsMap();
          var curT = smT[sdT] || { date: sdT, capacity: 4, booked: 0, blocked_hours: [], is_available: true };
          var bhT = Array.isArray(curT.blocked_hours) ? curT.blocked_hours.slice() : [];
          var pos = bhT.indexOf(hr);
          if (pos === -1) bhT.push(hr); else bhT.splice(pos, 1);
          bhT.sort();
          curT.blocked_hours = bhT;
          curT.date = sdT;
          smT[sdT] = curT;
          lsSet('bk_schedule_slots', smT);
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.saveSlot(sdT, curT);
          renderAdminBody();
          showToast('Jam ' + hr + (pos === -1 ? ' ditandai terisi' : ' dibuka kembali'), 'ok');
        } else if (e.target.closest('#adm-block-all-btn')) {
          if (!requireAdminSession()) return;
          var sdB = (document.getElementById('adm-slot-date') && document.getElementById('adm-slot-date').value) || state.slotDate;
          if (!sdB) return;
          var smB = getSlotsMap();
          var curB = smB[sdB] || { date: sdB, capacity: 0, booked: 0, blocked_hours: [], is_available: false };
          curB.blocked_hours = TIME_SLOTS.slice();
          curB.capacity = 0; curB.is_available = false; curB.date = sdB;
          smB[sdB] = curB;
          lsSet('bk_schedule_slots', smB);
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.saveSlot(sdB, curB);
          renderAdminBody(); showToast('Semua jam pada ' + sdB + ' ditutup', 'ok');
        } else if (e.target.closest('#adm-open-all-btn')) {
          if (!requireAdminSession()) return;
          var sdO = (document.getElementById('adm-slot-date') && document.getElementById('adm-slot-date').value) || state.slotDate;
          if (!sdO) return;
          var smO = getSlotsMap();
          var curO = smO[sdO] || { date: sdO, capacity: 4, booked: 0, blocked_hours: [], is_available: true };
          curO.blocked_hours = [];
          curO.capacity = Math.max(4, curO.capacity || 4); curO.is_available = true; curO.date = sdO;
          smO[sdO] = curO;
          lsSet('bk_schedule_slots', smO);
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.saveSlot(sdO, curO);
          renderAdminBody(); showToast('Semua jam pada ' + sdO + ' dibuka kembali', 'ok');
        } else if (e.target.closest('[data-pick-adm-date]')) {
          state.slotDate = e.target.closest('[data-pick-adm-date]').getAttribute('data-pick-adm-date');
          renderAdminBody();
        } else if (e.target.closest('#adm-save-slot-btn')) {
          if (!requireAdminSession()) return;
          var sd = document.getElementById('adm-slot-date').value;
          var cap = Number(document.getElementById('adm-slot-cap').value);
          if (!sd || isNaN(cap) || cap < 0) { showToast('Isi tanggal & kapasitas valid', 'err'); return; }
          state.slotDate = sd;
          var sm = getSlotsMap();
          var prev = sm[sd] || { date: sd, booked: 0, blocked_hours: [] };
          sm[sd] = { date: sd, capacity: cap, booked: prev.booked || 0, blocked_hours: Array.isArray(prev.blocked_hours) ? prev.blocked_hours : [], is_available: cap > (prev.booked || 0) };
          lsSet('bk_schedule_slots', sm);
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.saveSlot(sd, sm[sd]);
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
        if (e.target.hasAttribute && e.target.hasAttribute('data-adm-status')) {
          var bid = e.target.getAttribute('data-adm-status');
          var nst = e.target.value;
          var updatedHist = [];
          saveBookings(getBookings().map(function (b) {
            if (b.booking_id === bid) {
              b.order_status = nst;
              b.status_history = (b.status_history || []).concat([{ status: nst, at: nowStamp() }]);
              updatedHist = b.status_history;
            }
            return b;
          }));
          if (window.BK_FB && window.BK_FB.ready) window.BK_FB.updateBookingStatus(bid, nst, updatedHist);
          renderAdminBody(); showToast('Status pesanan diperbarui', 'ok');
        }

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
        var nb = document.getElementById('admin-notif-btn'); if (nb) nb.classList.add('hidden');
        stopAdminRealtime();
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
            var num = String(getSettings().wa || '6285924762408').replace(/\D/g, '');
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
        document.addEventListener(ev, function () {
          if (state.adminLoggedIn) resetIdleTimer();
        });
      });


  // Restore active admin session if valid & fingerprint matches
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
            showAdminDash();
          } else {
            sessionStorage.removeItem('bk_admin_session');
          }
        });
      } else {
        sessionStorage.removeItem('bk_admin_session');
      }
    }
  } catch (e) {}


  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'adm-slot-date' && e.target.value) {
      state.slotDate = e.target.value;
      renderAdminBody();
    }
  });
  var notifBtn = document.getElementById('admin-notif-btn');
  if (notifBtn) {
    notifBtn.addEventListener('click', function () {
      if (!window.BK_FB || !window.BK_FB.enableFcmPush) {
        showToast('Modul notifikasi belum tersedia.', 'err'); return;
      }
      window.BK_FB.enableFcmPush(function (payload) {
        var title = (payload && payload.notification && payload.notification.title) || 'Pesanan Baru — BisaKok';
        var body = (payload && payload.notification && payload.notification.body) || 'Ada pesanan baru masuk.';
        playOrderChime();
        showToast(title + ' · ' + body, 'ok');
      }).then(function (res) {
        showToast(res.reason || 'Status notifikasi diperbarui', res.ok ? 'ok' : 'err');
      });
    });
  }
  var bannerClose = document.getElementById('admin-new-order-close');
  if (bannerClose) {
    bannerClose.addEventListener('click', function () {
      var bn = document.getElementById('admin-new-order-banner');
      if (bn) bn.classList.add('hidden');
    });
  }

  applySiteConfig();
  updateLockUI();
  refreshIcons();
})();
