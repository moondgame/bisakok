# BisaKok — Modular Web App

Struktur proyek modular yang dipisahkan berdasarkan jenis file (HTML, CSS, JS, Assets, Database).

## Struktur Folder
```
bisakok/
├── index.html                  # Halaman utama
├── README.md                   # Dokumentasi proyek
├── css/
│   └── style.css               # Gaya Material You, animasi, skeleton shimmer, Lenis
├── js/
│   ├── tailwind-config.js      # Konfigurasi font & tema warna
│   └── app.js                  # Logika booking, voucher, tracking, GSAP, Lenis, #admin
├── assets/
│   └── images/                 # Seluruh foto layanan & QRIS USAHA MOOND
└── database/
    ├── supabase-setup.sql      # Skema Supabase PostgreSQL + auto-hapus > 30 hari
    └── firebase-setup.js       # Skema Firebase Firestore + runTransaction + TTL 30 hari
```

## Akses Panel Admin
Tidak ada tombol Admin di halaman publik. Buka URL dengan akhiran `#admin`:
`https://moondgame.github.io/bisakok/#admin`

## Push ke GitHub
```bash
git add .
git commit -m "Refactor BisaKok into modular folders (HTML, CSS, JS, assets, database)"
git push origin main
```
