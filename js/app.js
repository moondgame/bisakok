(function () {
      'use strict';
      var lenis = null;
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
      window._bkState = state;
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

      /* ════ APPLY CONFIG ════ */
      function applySiteConfig() {
        var cfg = getSettings();
        var st = lsGetStr('bk_status', 'available');
        var msgs = lsGet('bk_status_msg', {}) || {};
        var feats = lsGet('bk_feats', { rv: true, mt: false }) || {};
        var isAv = st === 'available';

        var brandEl = document.getElementById('header-brand');
        if (brandEl) brandEl.innerHTML = cfg.brand.toLowerCase() === 'bisakok' ? 'Bisa<span class="text-accent">Kok</span>' : esc(cfg.brand);
        var fdi = document.getElementById('footer-dana-inline'); if (fdi) fdi.textContent = cfg.dana;
        var waUrl = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent('Halo Admin ' + cfg.brand + '! Saya mau tanya jadwal & layanan.');
        var ctaWa = document.getElementById('cta-wa-btn'); if (ctaWa) ctaWa.href = waUrl;
        var botWa = document.getElementById('bottom-wa-link'); if (botWa) botWa.href = waUrl;
        var mtWaCur = document.getElementById('mt-wa-link'); if (mtWaCur) mtWaCur.href = waUrl;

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

        var showMt = !!(feats.mt && !state.adminLoggedIn);
        var mtEl = document.getElementById('maintenance-screen');
        if (showMt && !mtEl) {
          var mtTpl = document.getElementById('maintenance-tpl');
          if (mtTpl && mtTpl.content) {
            document.body.appendChild(mtTpl.content.cloneNode(true));
            var mtWa = document.getElementById('mt-wa-link');
            if (mtWa) mtWa.href = 'https://wa.me/' + String(cfg.wa || '6285924762408').replace(/\D/g, '');
            refreshIcons();
          }
        } else if (!showMt && mtEl && mtEl.parentNode) {
          mtEl.parentNode.removeChild(mtEl);
        }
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
          empty.innerHTML = '<i data-lucide="search-x" class="w-9 h-9 text-slate-300 mx-auto mb-3"></i>' +
            '<p class="font-bold text-ink">Layanan tidak ditemukan</p>' +
            '<p class="text-sm text-slate-500 mt-1">Coba kata kunci lain atau pilih "Request Lainnya".</p>' +
            '<button type="button" id="reset-filter-btn" class="mt-4 tap-target px-5 py-2.5 rounded-xl bg-ink text-white font-semibold text-sm">Reset Filter</button>';
          empty.classList.remove('hidden');
          refreshIcons();
          return;
        }
        empty.classList.add('hidden');

        grid.innerHTML = list.map(function (s) {
          var isSel = !!state.selectedIds[s.id];
          var durTxt = s.duration_minutes >= 60 ? (s.duration_minutes / 60).toFixed(s.duration_minutes % 60 ? 1 : 0) + ' jam' : s.duration_minutes + ' mnt';
          var hasImg = !!s.image_url;
          return '<article class="m3-card svc-anim-card group bg-white ' + (isSel ? 'ring-2 ring-accent' : '') + ' rounded-[28px] overflow-hidden flex flex-col justify-between">' +
            '<div data-detail-svc="' + s.id + '" role="button" tabindex="0" aria-label="Lihat detail ' + esc(s.name) + '" class="cursor-pointer focus:outline-none">' +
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
                  '<span class="ml-auto text-accent-dark font-semibold inline-flex items-center gap-0.5">Detail <i data-lucide="chevron-right" class="w-3 h-3"></i></span>' +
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
      /* ════ SERVICE DETAIL MODAL ════ */
      function openServiceDetail(svcId) {
        var s = SERVICES.find(function (x) { return x.id === svcId; });
        if (!s) return;
        var isSel = !!state.selectedIds[s.id];
        var cat = CATEGORIES.find(function (c) { return c.id === s.category_id; });
        var durTxt = s.duration_minutes >= 60 ? (s.duration_minutes / 60).toFixed(s.duration_minutes % 60 ? 1 : 0) + ' jam' : s.duration_minutes + ' menit';
        var rules = getServicePayRules()[s.id] || { methods: ['QRIS', 'DANA', 'COD', 'LATER'], require_dp: false };
        var payLabels = rules.methods.map(function (m) {
          var meta = ALL_PAY_METHODS.find(function (x) { return x.id === m; });
          return meta ? meta.label : m;
        });
        var incs = Array.isArray(s.includes) ? s.includes : [];

        document.getElementById('service-detail-body').innerHTML =
          '<div class="relative aspect-[16/10] bg-slate-100 overflow-hidden">' +
            (s.image_url ? '<img src="' + s.image_url + '" alt="' + esc(s.name) + '" width="800" height="500" class="w-full h-full object-cover" />' : '') +
            '<button type="button" id="close-detail-btn" aria-label="Tutup detail layanan" class="tap-target absolute top-4 right-4 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-ink shadow-md flex items-center justify-center"><i data-lucide="x" class="w-5 h-5"></i></button>' +
            (s.badge ? '<span class="absolute top-4 left-4 text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-full bg-white text-ink shadow-sm">' + esc(s.badge) + '</span>' : '') +
          '</div>' +
          '<div class="p-5 sm:p-7 space-y-5">' +
            '<div>' +
              '<div class="inline-flex items-center gap-2 text-xs font-semibold text-accent-dark bg-accent-soft px-3 py-1 rounded-full mb-2.5">' +
                '<span>' + esc(cat ? cat.name : 'Layanan') + '</span> · <span>' + durTxt + '</span> · <span>' + s.order_count + ' order</span>' +
              '</div>' +
              '<h2 class="font-display text-2xl sm:text-3xl font-extrabold text-ink leading-tight">' + esc(s.name) + '</h2>' +
              '<p class="text-sm sm:text-base text-slate-600 mt-2.5 leading-relaxed">' + esc(s.full_description || s.short_description) + '</p>' +
            '</div>' +
            (incs.length ? '<div class="bg-paper rounded-2xl p-4 sm:p-5 space-y-2.5">' +
              '<h3 class="text-xs font-bold uppercase tracking-wider text-slate-500">Yang Kamu Dapatkan</h3>' +
              '<ul class="space-y-2">' + incs.map(function (it) {
                return '<li class="flex items-start gap-2.5 text-sm text-ink"><i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i><span>' + esc(it) + '</span></li>';
              }).join('') + '</ul>' +
            '</div>' : '') +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="text-xs font-bold text-slate-500 mr-1">Metode bayar:</span>' +
              payLabels.map(function (lbl) {
                return '<span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">' + esc(lbl) + '</span>';
              }).join('') +
              (rules.require_dp ? '<span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800">Wajib DP 30%</span>' : '') +
            '</div>' +
          '</div>';

        document.getElementById('service-detail-footer').innerHTML =
          '<div class="flex items-center justify-between gap-3">' +
            '<div>' +
              '<div class="text-[11px] text-slate-500 font-medium">Harga mulai</div>' +
              '<div class="font-mono text-lg sm:text-xl font-bold text-ink">' + rupiah(s.price) + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-2">' +
              '<button type="button" data-detail-toggle="' + s.id + '" class="tap-target btn-tactile px-4 py-3 rounded-xl text-xs sm:text-sm font-bold border ' +
                (isSel ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white text-ink border-slate-300 hover:border-ink') + '">' +
                (isSel ? '✓ Dipilih' : '+ Pilih') +
              '</button>' +
              '<button type="button" data-detail-book="' + s.id + '" class="tap-target btn-tactile px-5 py-3 rounded-xl bg-accent hover:bg-accent-dark text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5">' +
                '<span>Pesan Sekarang</span><i data-lucide="arrow-right" class="w-4 h-4"></i>' +
              '</button>' +
            '</div>' +
          '</div>';

        document.getElementById('service-detail-modal').classList.remove('hidden');
        lockPageScroll();
        refreshIcons();
      }
      function closeServiceDetail() {
        var m = document.getElementById('service-detail-modal');
        if (m) m.classList.add('hidden');
        unlockPageScroll();
      }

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
                (function () {
                  var curSlot = state.date ? getSlot(state.date) : { blocked_hours: [] };
                  var blocked = Array.isArray(curSlot.blocked_hours) ? curSlot.blocked_hours : [];
                  if (state.time && blocked.indexOf(state.time) !== -1) state.time = '';
                  return TIME_SLOTS.map(function (t) {
                    var isBlk = blocked.indexOf(t) !== -1;
                    var act = !isBlk && state.time === t;
                    if (isBlk) {
                      return '<button type="button" disabled title="Jam ini sudah terisi" class="py-2 rounded-xl border border-red-100 bg-red-50/70 text-red-400 font-mono text-[11px] font-bold cursor-not-allowed line-through">' + t + '<span class="block font-sans text-[9px] font-semibold no-underline">Penuh</span></button>';
                    }
                    return '<button type="button" data-time="' + t + '" class="tap-target btn-tactile py-2.5 rounded-xl border font-mono text-xs font-bold ' + (act ? 'bg-accent text-white border-accent' : 'bg-white text-slate-700 border-slate-200 hover:border-ink') + '">' + t + '</button>';
                  }).join('');
                })() +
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
          var blkLen = Array.isArray(slot.blocked_hours) ? slot.blocked_hours.length : 0; var full = !past && (!slot.is_available || slot.booked >= slot.capacity || blkLen >= TIME_SLOTS.length);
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
        if ((el = e.target.closest('[data-detail-toggle]'))) {
          var dsid = el.getAttribute('data-detail-toggle');
          if (state.selectedIds[dsid]) { delete state.selectedIds[dsid]; showToast('Layanan dihapus'); }
          else { state.selectedIds[dsid] = true; showToast('Ditambahkan ke pesanan', 'ok'); }
          renderServices(); openServiceDetail(dsid); return;
        }
        if ((el = e.target.closest('[data-detail-book]'))) {
          var bsid = el.getAttribute('data-detail-book');
          state.selectedIds[bsid] = true;
          renderServices();
          closeServiceDetail();
          openBooking(2); return;
        }
        if (e.target.closest('#close-detail-btn') || e.target.id === 'service-detail-modal') {
          closeServiceDetail(); return;
        }
        if ((el = e.target.closest('[data-detail-svc]')) && !e.target.closest('[data-toggle-svc]')) {
          openServiceDetail(el.getAttribute('data-detail-svc')); return;
        }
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
        if ((el = e.target.closest('[data-cal-date]'))) { syncInputs(); state.date = el.getAttribute('data-cal-date'); renderBookingStep(); return; }
        if ((el = e.target.closest('[data-time]'))) { state.time = el.getAttribute('data-time'); renderBookingStep(); return; }
        if ((el = e.target.closest('[data-pay]'))) { state.paymentMethod = el.getAttribute('data-pay'); if (state.lastBooking) { state.lastBooking.payment.method = state.paymentMethod; saveBookings(getBookings().map(function(x){ return x.booking_id===state.lastBooking.booking_id ? state.lastBooking : x; })); if (window.BK_FB && window.BK_FB.ready) window.BK_FB.updateBookingPayment(state.lastBooking.booking_id, state.lastBooking.payment); } renderBookingStep(); return; }
        if ((el = e.target.closest('[data-pay-type]'))) { state.paymentType = el.getAttribute('data-pay-type'); if (state.lastBooking) { state.lastBooking.payment.type = state.paymentType; saveBookings(getBookings().map(function(x){ return x.booking_id===state.lastBooking.booking_id ? state.lastBooking : x; })); if (window.BK_FB && window.BK_FB.ready) window.BK_FB.updateBookingPayment(state.lastBooking.booking_id, state.lastBooking.payment); } renderBookingStep(); return; }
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
          if (window.BK_FB && window.BK_FB.ready) { window.BK_FB.saveBooking(booking); }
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
            if (window.BK_FB && window.BK_FB.ready) { window.BK_FB.saveBooking(booking); }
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
        }
      });

      document.addEventListener('change', function (e) {
        if (e.target.id === 'bk-proof' && e.target.files && e.target.files[0]) {
          state.proofFileName = e.target.files[0].name; renderBookingStep();
        }
        if (e.target.id === 'bk-photo' && e.target.files && e.target.files[0]) {
          state.refPhotoName = e.target.files[0].name; renderBookingStep();
        }
      });

      document.getElementById('quick-search').addEventListener('input', function (e) { state.search = e.target.value; renderServices(); });
      document.getElementById('sort-select').addEventListener('change', function (e) { state.sort = e.target.value; renderServices(); });
      document.addEventListener('click', function (ev) { if (ev.target.closest('#reset-filter-btn')) { state.search = ''; state.category = 'all'; document.getElementById('quick-search').value = ''; renderCategories(); renderServices(); } });
      document.getElementById('ann-close-btn').addEventListener('click', function () { document.getElementById('ann-bar').classList.add('hidden'); });
      document.getElementById('share-link-btn').addEventListener('click', function () { copyText(window.location.href, 'Link berhasil disalin'); });
      document.getElementById('close-booking-btn').addEventListener('click', closeBooking);
      document.getElementById('close-tracking-btn').addEventListener('click', closeTracking);
      document.getElementById('tracking-form').addEventListener('submit', function (e) { e.preventDefault(); doTrack(document.getElementById('track-input').value); });

      function closeReviewModal() {
        var rm = document.getElementById('review-modal');
        if (rm) rm.classList.add('hidden');
        unlockPageScroll();
      }
      document.getElementById('toggle-review-form-btn').addEventListener('click', function () {
        var rm = document.getElementById('review-modal');
        if (rm) { rm.classList.remove('hidden'); lockPageScroll(); renderStarPicker(); refreshIcons(); }
      });
      document.getElementById('close-review-form-btn').addEventListener('click', closeReviewModal);
      document.getElementById('review-modal').addEventListener('click', function (ev) { if (ev.target.id === 'review-modal') closeReviewModal(); });
      document.getElementById('rv-submit-btn').addEventListener('click', function () {
        var inv = (document.getElementById('rv-invoice').value || '').trim().toUpperCase();
        var nm = document.getElementById('rv-nama').value.trim(), ly = document.getElementById('rv-layanan').value.trim(), tx = document.getElementById('rv-teks').value.trim();
        var err = document.getElementById('rv-err');
        if (!/^INV-\d{8}-\d{4}$/.test(inv)) {
          err.textContent = 'Masukkan ID Invoice yang valid (format: INV-YYYYMMDD-1234).'; err.classList.remove('hidden'); return;
        }
        if (!state.rvStar || !nm || !ly || !tx) {
          err.textContent = 'Pilih bintang dan lengkapi semua kolom.'; err.classList.remove('hidden'); return;
        }
        err.classList.add('hidden');
        var list = lsGet('bk_reviews', []);
        list.push({ invoice_id: inv, nama: nm, layanan: ly, bintang: state.rvStar, teks: tx });
        lsSet('bk_reviews', list);
        document.getElementById('rv-invoice').value = '';
        document.getElementById('rv-nama').value = '';
        document.getElementById('rv-layanan').value = '';
        document.getElementById('rv-teks').value = '';
        state.rvStar = 0;
        closeReviewModal();
        renderReviews();
        showToast('Terima kasih! Ulasan terverifikasi berhasil dikirim.', 'ok');
      });


      function checkAdminHash() {
        if (window.location.hash === '#admin') {
          window.location.replace('admin.html');
        }
      }
      window.addEventListener('hashchange', checkAdminHash);
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { closeReviewModal(); closeServiceDetail(); closeBooking(); closeTracking(); }
        if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.hasAttribute && e.target.hasAttribute('data-detail-svc')) {
          e.preventDefault();
          openServiceDetail(e.target.getAttribute('data-detail-svc'));
        }
      });

      applySiteConfig();
      renderHomePromos();
      renderCategories();
      renderServices();
      renderReviews();
      renderFaqs();
      refreshIcons();
      checkAdminHash();
      if (window.BK_FB && window.BK_FB.ready && window.BK_FB.listenSlots) {
        window.BK_FB.listenSlots(function (map) {
          lsSet('bk_schedule_slots', map);
          if (!document.getElementById('booking-modal').classList.contains('hidden') && state.step === 2) {
            renderBookingStep();
          }
        });
      }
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

