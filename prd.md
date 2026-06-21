# Product Requirements Document (PRD)
# Aplikasi Lelang Online Real-Time — "LelangKu"

| | |
|---|---|
| **Versi Dokumen** | 1.0 |
| **Tanggal** | 21 Juni 2026 |
| **Status** | Draft untuk Review |
| **Pemilik Produk** | TBD |
| **Prioritas Utama** | Real-time, Ringan (Lightweight), Cepat (Fast) |

---

## 1. Ringkasan Eksekutif

LelangKu adalah platform lelang online yang memungkinkan penjual (seller) memposting barang/jasa untuk dilelang, dan pembeli (bidder) bersaing menawar secara **real-time** dengan pengalaman yang **cepat, ringan, dan profesional**. Berbeda dari marketplace fixed-price biasa, fokus produk ini adalah pada **ketepatan waktu (timing), keadilan (fairness), dan kepercayaan (trust)** — tiga hal yang paling sering jadi sumber komplain di aplikasi lelang digital.

Tiga prinsip desain non-negotiable:
1. **Real-time** — perubahan bid harus terlihat oleh semua bidder dalam hitungan milidetik, tanpa refresh halaman.
2. **Ringan** — ukuran bundle kecil, hemat data, tetap lancar di koneksi 3G/4G dan device kelas menengah-bawah (mengikuti kondisi pasar Indonesia).
3. **Cepat** — interaksi inti (lihat lot → pasang bid → konfirmasi) harus selesai dalam waktu sangat singkat, idealnya bid terkonfirmasi ke seluruh user dalam **< 200ms** dari sisi server, dan halaman utama termuat dalam **< 2 detik** pada koneksi 4G.

---

## 2. Latar Belakang & Riset Pasar

Berdasarkan riset arsitektur dan UX platform lelang yang sudah berjalan (Whatnot-style live commerce, Bidlogix, Bidsquare Cloud, Wavebid, sistem lelang real estate, dll), ditemukan beberapa pola industri yang relevan:

- Platform lelang modern memisahkan **logika real-time** (bidding, timer, status) dari **lapisan berat lainnya** (video streaming, payment, reporting) agar sistem inti tetap ringan dan cepat — komunikasi bid memakai WebSocket yang dipisah dari video stream agar update bid terhubung langsung ke WebSocket untuk status real-time, terlepas dari delay video.
- Studi kasus platform lelang global menetapkan target **update bid harus tampil ke semua user dalam <200ms**, sementara video boleh delay hingga 5 detik karena bid harus tercatat agar bisa diaudit, dan update harus tampil ke semua pengguna dalam kurang dari 200 milidetik.
- Untuk skala tinggi, arsitektur umum memakai **API stateless di balik load balancer, message queue untuk urutan bid yang adil, dan broker pub/sub ringan (mis. MQTT/WebSocket)** untuk push update ke client, karena sistem harus menangani ribuan bid yang masuk dalam hitungan milidetik dengan latensi rendah dan keadilan urutan bid.
- Masalah klasik "siapa yang menang jika dua bid datang di waktu yang (hampir) sama" diselesaikan dengan **timestamp di sisi server**, bukan di sisi client, karena jika dua bidder memasang nilai yang sama pada milidetik yang sama, sistem harus menentukan pemenang berdasarkan timestamp server.
- **Anti-sniping** (bid di detik-detik akhir untuk mencegah lawan merespons) adalah masalah UX yang harus diselesaikan di level produk, bukan hanya teknis — solusi standar industri adalah **soft-close / auto-extend**: jika ada bid baru dalam jendela waktu tertentu menjelang akhir, timer otomatis diperpanjang, sebagaimana diterapkan platform lelang properti yang memperpanjang timer otomatis 1 menit jika ada bid masuk pada 60 detik terakhir, dan akan terus diperpanjang sampai tidak ada bid baru lagi.
- **Proxy/Max bid** (bidder memasang batas maksimum, sistem otomatis menaikkan bid sekecil mungkin saat tersaingi) adalah fitur yang sangat diharapkan pengguna karena mengurangi kebutuhan memantau lelang terus-menerus, terbukti dari platform yang memungkinkan pengguna memasukkan jumlah maksimum yang mereka mau bayar, lalu sistem otomatis menawar dengan kenaikan terkecil hanya saat ada penawar lain yang menyaingi.
- Untuk mencegah bid yang "terlalu kecil" memperlambat lelang, sebagian besar platform menerapkan **bid increment** (kenaikan minimum) yang transparan dan kadang dinamis sesuai rentang harga, mengikuti praktik bahwa bid increment adalah jumlah minimum kenaikan dari bid tertinggi saat ini, yang berguna menjaga laju lelang dan mencegah kenaikan yang terlalu kecil.
- Pada sisi engagement, kenaikan/menurunnya minat bidder sangat dipengaruhi oleh **harga pembukaan dan ukuran increment** — harga pembuka yang pas dan increment yang disesuaikan otomatis menjaga lelang tetap kompetitif tanpa membuat orang berhenti menawar terlalu cepat ataupun membuat lelang berjalan terlalu lama.

**Kesimpulan riset untuk produk ini:** arsitektur harus memisahkan jalur real-time (bid, timer) dari jalur berat (gambar, riwayat, laporan), menggunakan WebSocket, timestamp server sebagai sumber kebenaran tunggal, dan menerapkan soft-close anti-sniping serta proxy bidding sebagai fitur inti — bukan tambahan.

---

## 3. Tujuan Produk (Goals)

| Tujuan | Metrik Keberhasilan (KPI) |
|---|---|
| Pengalaman bidding real-time tanpa lag | Update bid tampil ke semua user < 200ms (p95) |
| Aplikasi ringan & cepat dimuat | First Contentful Paint < 1.5s, bundle JS awal < 200KB (gzip) |
| Lelang adil, anti-sniping | 0% komplain "snipe tidak adil" tervalidasi tiap bulan setelah fitur soft-close aktif |
| Kepercayaan transaksi | Tingkat penyelesaian transaksi (settlement) > 95% |
| Mudah dipakai pemula | Bidder baru bisa memasang bid pertama < 30 detik sejak buka halaman lot |
| Retensi | Bidder kembali untuk lelang berikutnya > 40% dalam 30 hari |

### Non-Goals (di luar scope v1)
- Live video streaming auctioneer (akan dipertimbangkan di v2 sebagai modul terpisah agar tidak membebani sistem inti).
- Lelang reverse/procurement B2B kompleks.
- Marketplace fixed-price biasa (beli langsung tanpa lelang) — kecuali fitur "Buy Now" sebagai opsi di lot lelang.

---

## 4. Target Pengguna & Persona

### 4.1 Bidder (Penawar)
- Ingin tahu **status lelang secara instan** tanpa refresh.
- Tidak suka kalah karena lag atau snipe yang tidak adil.
- Menghargai kemudahan: notifikasi saat ter-outbid, kemampuan auto-bid (proxy bid).
- Banyak mengakses dari mobile dengan koneksi data terbatas → aplikasi harus ringan.

### 4.2 Seller (Penjual/Lelang Rumah)
- Perlu alat membuat listing/lot lelang dengan cepat (judul, foto, harga dasar, reserve price, durasi).
- Perlu dashboard pemantauan lelang berjalan secara real-time.
- Perlu laporan settlement otomatis (siapa pemenang, berapa harga final, invoice).

### 4.3 Admin/Operator Platform
- Mengelola kategori, moderasi listing, verifikasi user, menangani dispute.
- Memantau kesehatan sistem (lelang yang macet, bid mencurigakan/shill bidding).

---

## 5. Alur Pengguna Utama (User Flows)

### 5.1 Flow Bidder — Memasang Bid
1. Bidder membuka halaman daftar lelang (Beranda) → melihat kartu lot dengan harga saat ini & countdown real-time.
2. Klik salah satu lot → masuk **Halaman Detail Lot** → melihat foto, deskripsi, riwayat bid live, dan timer.
3. Bidder login/registrasi (jika belum) → opsional **verifikasi deposit/KYC** untuk lot bernilai tinggi.
4. Bidder memasukkan nominal bid (atau pilih increment cepat: +1 step) → klik **"Pasang Bid"**.
5. Sistem validasi di server (bid > current highest + increment minimum) → jika valid, bid tersimpan dengan timestamp server → **broadcast ke semua client yang terhubung** dalam < 200ms.
6. Jika bid masuk pada jendela anti-snipe (mis. 30 detik terakhir) → timer otomatis extend.
7. Bidder yang ter-outbid menerima **notifikasi instan** (in-app + push).
8. Saat lelang berakhir, sistem mengumumkan pemenang → trigger flow checkout/pembayaran.

### 5.2 Flow Proxy/Auto-Bid
1. Bidder memasukkan **bid maksimum** yang ingin disetujui sistem.
2. Sistem otomatis menaikkan bid bidder hanya sebesar increment minimum setiap kali tersaingi, hingga mencapai batas maksimum.
3. Bidder mendapat notifikasi jika auto-bid-nya sudah mencapai batas maksimum dan tersaingi oleh bidder lain.

### 5.3 Flow Seller — Membuat Lot Lelang
1. Seller login → ke **Dashboard Seller** → klik "Buat Lelang Baru".
2. Mengisi: judul, kategori, foto (multi-upload), deskripsi, harga dasar, reserve price (opsional, tersembunyi), increment, waktu mulai & durasi, opsi "Buy Now" (opsional).
3. Preview lot → submit → (opsional) moderasi admin → lot tayang sesuai jadwal.
4. Seller memantau lelang berjalan dari dashboard real-time (jumlah bidder aktif, harga saat ini, riwayat bid).
5. Setelah lelang selesai → sistem generate invoice otomatis ke pemenang dan notifikasi ke seller.

### 5.4 Flow Admin — Moderasi & Monitoring
1. Admin memantau dashboard sistem: lelang aktif, lelang bermasalah (bid anomali, laporan user).
2. Admin dapat menangguhkan lot atau user yang melanggar aturan.
3. Admin mengelola kategori dan kebijakan increment/anti-snipe default.

---

## 6. Fitur & Requirement Fungsional

### 6.1 Fitur Inti (Must-Have, v1)

| # | Fitur | Deskripsi | Prioritas |
|---|---|---|---|
| F1 | **Real-time Bid Engine** | Update bid via WebSocket, broadcast ke semua client < 200ms | P0 |
| F2 | **Server-Authoritative Timer** | Timer lelang dihitung & divalidasi di server, client hanya menampilkan (mencegah manipulasi jam lokal) | P0 |
| F3 | **Anti-Sniping (Soft Close)** | Bid yang masuk dalam jendela waktu akhir (mis. 30–60 detik) otomatis memperpanjang waktu lelang | P0 |
| F4 | **Bid Increment Dinamis** | Kenaikan minimum bid otomatis menyesuaikan rentang harga lot | P0 |
| F5 | **Proxy/Max Bid (Auto-Bid)** | Bidder set batas maksimum, sistem bid otomatis dengan kenaikan minimum | P0 |
| F6 | **Riwayat Bid Live & Audit Trail** | Semua bid tercatat permanen dengan timestamp server, dapat diaudit | P0 |
| F7 | **Notifikasi Real-time** | In-app + push: outbid, lelang akan berakhir, menang, dll | P0 |
| F8 | **Manajemen Lot (Seller)** | CRUD lot lelang, upload foto, atur reserve price & increment | P0 |
| F9 | **Pencarian & Filter Lot** | Cari berdasarkan kategori, harga, status (berjalan/segera/selesai) | P0 |
| F10 | **Autentikasi & Verifikasi** | Login/registrasi, opsional verifikasi identitas/deposit untuk lot tertentu | P0 |
| F11 | **Checkout & Invoice Otomatis** | Setelah menang, generate invoice, integrasi metode pembayaran | P0 |
| F12 | **Mode Hemat Data (Lite Mode)** | Mode tampilan minim gambar/animasi untuk koneksi lambat | P1 |

### 6.2 Fitur Lanjutan (Should-Have, v1.x)

| # | Fitur | Deskripsi |
|---|---|---|
| F13 | Reserve Price Tersembunyi | Harga minimum yang harus tercapai agar lot terjual, tidak terlihat bidder |
| F14 | "Buy Now" / Beli Langsung | Opsi beli langsung sebelum ada bid kompetitif tertentu |
| F15 | Watchlist / Favorit | Bidder dapat menyimpan lot untuk dipantau |
| F16 | Dashboard Analitik Seller | Statistik performa lelang (jumlah bidder, konversi, harga rata-rata) |
| F17 | Multi-bahasa & Multi-currency | Mendukung ekspansi pasar |
| F18 | Verifikasi Anti-Bot (Captcha ringan) | Mencegah bid otomatis ilegal/scalping |

### 6.3 Fitur Masa Depan (Could-Have, v2+)
- Live streaming auctioneer (terpisah dari core bidding service agar tetap ringan).
- Lelang grup/lot bundling.
- Sistem reputasi bidder & seller.
- API publik untuk integrasi pihak ketiga.

---

## 7. Requirement Non-Fungsional (Kualitas Sistem)

### 7.1 Performa & Real-Time
- **Latensi broadcast bid:** P95 < 200ms dari bid masuk ke server hingga tampil di semua client yang terhubung.
- **Update timer:** sinkron antar-client dalam toleransi ±1 detik (server adalah sumber kebenaran).
- **Concurrent users per lot:** sistem harus tetap stabil meski ribuan bidder memantau 1 lot bersamaan.
- **Fair ordering:** dua bid yang datang "bersamaan" diputuskan pemenangnya berdasarkan timestamp server, bukan timestamp client.

### 7.2 Ringan (Lightweight)
- **Ukuran bundle JS awal:** < 200KB gzipped untuk halaman utama.
- **First Contentful Paint:** < 1.5 detik pada koneksi 4G standar.
- **Time to Interactive:** < 2.5 detik.
- Gambar dikompresi otomatis & disajikan dalam format modern (WebP/AVIF) dengan lazy-loading.
- Hindari library berat yang tidak esensial; gunakan code-splitting per halaman.
- Sediakan **Lite Mode**: menonaktifkan animasi/gambar resolusi tinggi untuk hemat data.

### 7.3 Skalabilitas & Keandalan
- Arsitektur **stateless API** di belakang load balancer agar bisa horizontal scaling.
- **Message queue** (mis. Kafka/RabbitMQ) untuk memastikan urutan bid tetap adil saat traffic tinggi.
- **Database tahan tulis-tinggi** untuk pencatatan bid (write-heavy workload).
- Redundansi & failover agar lelang tidak terhenti saat satu server gagal.
- **Audit log tidak dapat diubah (immutable)** untuk semua bid demi kepercayaan dan kepatuhan.

### 7.4 Keamanan
- Autentikasi aman (hashing password standar industri, opsi 2FA).
- Validasi bid **selalu di sisi server**, tidak pernah percaya input client mentah.
- Rate-limiting untuk mencegah bid spam/bot.
- Enkripsi data saat transit (HTTPS/WSS) dan saat disimpan untuk data sensitif.
- Deteksi pola bid mencurigakan (shill bidding, kolusi).

### 7.5 Aksesibilitas & Kompatibilitas
- Responsif penuh: mobile, tablet, desktop.
- Kontras warna dan ukuran tombol memenuhi standar aksesibilitas (WCAG AA minimal untuk elemen interaktif utama).
- Berfungsi baik pada browser umum dan koneksi data terbatas (penting untuk pasar Indonesia).

---

## 8. Arsitektur Teknis (Rekomendasi Tingkat Tinggi)

> Catatan: ini rekomendasi arsitektur berbasis riset industri, bukan keputusan final — tim engineering perlu validasi lebih lanjut sesuai kapasitas tim dan budget.

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT (Web/Mobile)                      │
│   - Tampilan ringan, lazy-load gambar, WebSocket client          │
│   - State lelang lokal di-sync dari server (bukan sumber kebenaran)│
└───────────────────────────┬───────────────────────────────────────┘
                             │ WSS (WebSocket aman) + REST (untuk aksi non-realtime)
┌───────────────────────────▼───────────────────────────────────────┐
│                     API GATEWAY / LOAD BALANCER                   │
└───────────────────────────┬───────────────────────────────────────┘
              ┌──────────────┼───────────────┐
              ▼              ▼               ▼
   ┌─────────────────┐ ┌───────────────┐ ┌──────────────────┐
   │  Bid Service      │ │ Auction Timer │ │ User/Auth Service │
   │  (stateless, cepat│ │ Service (cron │ │ (login, profil)   │
   │  validasi & commit)│ │ tick interval │ │                    │
   └────────┬──────────┘ │ singkat)      │ └──────────────────┘
            │            └───────┬───────┘
            ▼                    ▼
   ┌─────────────────────────────────────┐
   │     Message Queue (urutan adil)      │
   └────────────────┬─────────────────────┘
                     ▼
   ┌─────────────────────────────────────┐
   │  Pub/Sub Broker → push ke semua client│
   │  yang sedang melihat lot terkait     │
   └────────────────┬─────────────────────┘
                     ▼
   ┌─────────────────────────────────────┐
   │  Database (write-heavy, audit trail) │
   │  + Cache (hot data: lot aktif, harga) │
   └─────────────────────────────────────┘
```

**Prinsip kunci dari riset:**
- Pisahkan **logika bidding/timer** (harus sangat ringan & cepat) dari fitur berat lain seperti **media/gambar, laporan, dan (jika ada nanti) video** — supaya beban tinggi di satu bagian tidak mengganggu kecepatan bidding.
- Gunakan **WebSocket** khusus untuk update real-time, **REST API** untuk aksi yang tidak butuh push instan (lihat profil, riwayat transaksi, dll).
- **Cache data "panas"** (harga lot aktif, status lelang) di memory cache agar baca cepat tanpa membebani database utama.
- **Cron/worker interval pendek** untuk mengecek dan menutup lelang yang waktunya habis secara presisi.

---

## 9. Rancangan UI/UX

### 9.1 Prinsip Desain
1. **Kejelasan instan** — bidder harus tahu dalam < 3 detik: harga saat ini, sisa waktu, apakah dia memimpin atau tersaingi.
2. **Minim klik** — pasang bid idealnya 1–2 tap/klik.
3. **Profesional & dapat dipercaya** — palet warna netral dengan 1 warna aksen tegas untuk elemen "live"/urgent (mis. merah/oranye untuk countdown, hijau untuk "Anda memimpin").
4. **Feedback nyata-waktu** — setiap aksi (bid berhasil, ter-outbid, lelang diperpanjang) punya indikator visual + microcopy yang jelas, tanpa perlu refresh.
5. **Ringan secara visual juga** — hindari animasi berat; gunakan transisi halus singkat (150–250ms) agar terasa responsif tanpa membebani render.

### 9.2 Komponen Utama UI

**A. Kartu Lot (Lot Card) — Halaman Daftar**
- Thumbnail gambar (lazy-load, ukuran teroptimasi)
- Judul lot, kategori
- Harga saat ini (besar, bold)
- Status real-time: "🔴 LIVE" / "Segera dimulai" / "Selesai"
- Countdown timer (update tiap detik via client tick, tersinkron ulang dari server periodik)
- Jumlah bidder aktif (indikator sosial proof)

**B. Halaman Detail Lot**
- Galeri foto besar di atas/samping
- Panel bidding (sticky di mobile—selalu terlihat saat scroll):
  - Harga tertinggi saat ini + nama/inisial bidder terdepan (tersamarkan demi privasi, mis. "Bidder***23")
  - Input nominal bid + tombol quick-increment (+1 step, +2 step)
  - Tombol besar **"Pasang Bid"** (warna aksen, jelas, mudah ditekan di mobile)
  - Opsi "Atur Auto-Bid (Proxy)" sebagai link sekunder
  - Countdown timer mencolok, berubah warna saat memasuki fase akhir (mis. kuning di 5 menit terakhir, merah di 1 menit terakhir)
  - Indikator "Lelang diperpanjang +30 detik" muncul sebagai toast saat anti-snipe aktif
- Riwayat bid live (list yang auto-scroll/update, terbaru di atas)
- Deskripsi & detail barang
- Status "Anda memimpin" / "Anda tersaingi — bid lagi?" dengan warna jelas (hijau/oranye)

**C. Dashboard Seller**
- Ringkasan: lelang aktif, lelang akan datang, lelang selesai
- Grafik sederhana: jumlah bid masuk per lot secara real-time
- Form pembuatan lot yang ringkas (wizard 3 langkah: Info Dasar → Foto → Aturan Lelang)

**D. Notifikasi**
- Toast in-app untuk event langsung (ter-outbid, menang, diperpanjang)
- Badge counter di ikon notifikasi
- Push notification untuk event penting saat user tidak di app (lelang akan berakhir dalam 5 menit, dll)

### 9.3 Palet & Gaya Visual (Rekomendasi)
- **Warna dasar:** netral (putih/abu gelap untuk dark mode opsional) agar konten/foto barang jadi fokus utama.
- **Warna aksen "live":** merah/oranye untuk urgensi waktu, hijau untuk status memimpin, kuning untuk peringatan auto-extend.
- **Tipografi:** sans-serif yang tegas dan mudah dibaca pada ukuran kecil (angka harga harus tetap jelas di layar kecil).
- **Ikonografi:** minimal, konsisten, hindari ilustrasi berat yang memperbesar ukuran halaman.

---

## 10. Aturan Bisnis Kunci (Business Rules)

1. **Bid minimum** = harga tertinggi saat ini + increment minimum yang berlaku di rentang harga tersebut.
2. **Jendela anti-snipe** default: 30–60 detik sebelum waktu berakhir (dapat dikonfigurasi seller/admin per kategori).
3. **Perpanjangan otomatis**: setiap bid baru dalam jendela anti-snipe memperpanjang waktu lelang dengan durasi tetap (mis. +1–2 menit), dapat berulang tanpa batas hingga tidak ada bid baru.
4. **Proxy bid**: hanya menaikkan bid bidder sebesar increment minimum yang dibutuhkan untuk tetap memimpin, tidak langsung melompat ke nilai maksimum.
5. **Reserve price**: jika harga akhir lelang tidak mencapai reserve price tersembunyi, lot dinyatakan "tidak terjual" meski ada bid tertinggi.
6. **Tie-breaking**: jika dua bid bernilai sama persis masuk nyaris bersamaan, pemenang ditentukan oleh **timestamp server** yang lebih awal — bukan timestamp client.
7. **Bid tidak dapat dibatalkan** setelah terkonfirmasi server, untuk menjaga integritas lelang (kecuali kebijakan admin dalam kasus error sistem terverifikasi).
8. **Verifikasi bidder**: lot dengan nilai di atas ambang tertentu mewajibkan verifikasi identitas/deposit sebelum bidder dapat memasang bid.

---

## 11. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Lonjakan trafik di detik-detik akhir lelang populer | Bid delay/gagal, komplain | Load testing rutin, auto-scaling, message queue untuk antrian bid yang adil |
| Manipulasi waktu di sisi client (jam HP diubah) | Bid tidak adil | Timer & validasi waktu **selalu** dihitung di server |
| Shill bidding (penjual menawar barang sendiri) | Kepercayaan turun | Deteksi pola bid mencurigakan, larangan tegas di T&C, audit log |
| Bot/auto-bid ilegal di luar sistem | Lelang tidak adil bagi user biasa | Rate limiting, captcha ringan, deteksi pola request |
| Koneksi user terputus saat bid kritis | User merasa dirugikan | Reconnect otomatis WebSocket + sinkronisasi ulang state lelang saat reconnect |
| Aplikasi terlalu berat di device low-end | Kehilangan user di pasar utama | Lite Mode, lazy-load, code-splitting, uji performa di device kelas bawah |
| Dispute pembayaran setelah menang lelang | Kerugian seller/bidder | Invoice otomatis, deposit/escrow untuk lot bernilai tinggi, kebijakan dispute jelas |

---

## 12. Rekomendasi Stack Teknologi (Contoh, Tidak Mengikat)

| Layer | Opsi yang Umum Dipakai di Industri |
|---|---|
| Real-time transport | WebSocket native / Socket.IO / MQTT |
| Backend bidding service | Node.js, Go, Elixir, atau Rust — dipilih untuk konkurensi tinggi & latensi rendah |
| Message queue | Kafka atau RabbitMQ untuk urutan bid yang adil saat traffic tinggi |
| Database utama | PostgreSQL (konsistensi kuat) dengan strategi caching untuk data "panas" |
| Cache | Redis untuk harga & status lot aktif |
| Frontend web | Framework ringan dengan code-splitting (mis. React/Vue dengan bundling teroptimasi) |
| Mobile | Native atau cross-platform (React Native/Flutter) sesuai kebutuhan tim |
| Infrastruktur | Cloud dengan auto-scaling; pertimbangkan biaya streaming/bandwidth sejak awal jika nanti menambah video |

> Catatan: pemilihan akhir tetap perlu disesuaikan dengan kapasitas tim engineering, budget, dan target skala pengguna riil.

---

## 13. Roadmap Bertahap

| Fase | Fokus | Estimasi Cakupan |
|---|---|---|
| **Fase 1 — MVP** | F1–F11: bid real-time, anti-snipe, proxy bid, manajemen lot, auth, checkout dasar | Inti produk dapat dipakai end-to-end |
| **Fase 2 — Penyempurnaan** | F12–F18: lite mode, reserve price, buy now, watchlist, analitik seller | Penyempurnaan pengalaman & retensi |
| **Fase 3 — Ekspansi** | Live streaming auctioneer (modul terpisah), multi-bahasa/currency, API publik | Pertumbuhan & diferensiasi |

---

## 14. Metrik Sukses Pasca-Peluncuran

- **Latensi bid p95 < 200ms** dipantau terus-menerus via monitoring real-time.
- **Tingkat error bid** (bid gagal karena race condition/bug) < 0.1%.
- **Waktu rata-rata bidder baru hingga bid pertama** < 30 detik.
- **Net Promoter Score (NPS)** bidder dan seller dipantau setiap kuartal.
- **Tingkat penyelesaian transaksi** (lelang menang → pembayaran selesai) > 95%.
- **Crash rate aplikasi mobile** < 0.5%.

---

## 15. Lampiran — Ringkasan Sumber Riset

Dokumen ini disusun berdasarkan sintesis riset terkini (2025–2026) mengenai arsitektur platform lelang real-time, praktik anti-sniping, proxy bidding, dan studi UX dari berbagai penyedia software lelang (termasuk pendekatan WebSocket/MQTT untuk real-time, soft-close anti-snipe, dan desain bid increment dinamis) yang menjadi rujukan rekomendasi teknis dan UX dalam dokumen ini.

---

*Dokumen ini adalah draft awal PRD dan disarankan untuk direview bersama tim engineering, desain, dan bisnis sebelum masuk ke tahap perencanaan sprint.*