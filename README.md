# 🏷️ LelangKu - Platform Lelang Online Real-Time

Platform lelang online real-time yang memungkinkan penjual memposting barang untuk dilelang dan pembeli bersaing menawar secara real-time dengan pengalaman yang cepat, ringan, dan profesional.

## ✨ Fitur Utama

### Real-Time Bidding Engine
- Update bid via WebSocket ke semua client dalam < 200ms
- Server-authoritative timer (mencegah manipulasi waktu client)
- Anti-sniping (soft close) — timer otomatis diperpanjang saat bid di detik akhir

### Proxy/Max Bid (Auto-Bid)
- Bidder mengatur batas maksimum, sistem otomatis menaikkan bid dengan kenaikan minimum
- Notifikasi saat auto-bid mencapai batas

### Manajemen Lelang
- Seller dashboard dengan wizard 3 langkah (Info → Foto → Aturan)
- Kategori, reserve price, buy now price
- Live bid history & viewer count

### Keamanan
- JWT Authentication
- Validasi bid di sisi server (server-authoritative)
- Rate limiting anti-spam
- Immutable audit trail untuk semua bid

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS |
| Backend | Node.js + Express + Socket.IO |
| Database | PostgreSQL + Prisma ORM |
| Cache | Redis |
| Deploy | Docker + Docker Compose + Nginx |

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis 6+ (opsional, aplikasi tetap jalan tanpa Redis)
- Docker & Docker Compose (untuk deployment)

### Development (Local)

```bash
# 1. Clone & install dependencies
cd backend && npm install
cd ../frontend && npm install

# 2. Setup database
cd ../backend
cp ../.env.example .env
# Edit .env sesuai konfigurasi database Anda
npx prisma generate
npx prisma db push
node prisma/seed.js

# 3. Start backend
npm run dev

# 4. Start frontend (terminal baru)
cd ../frontend
npm run dev
```

Buka http://localhost:5173

### Production (Docker)

```bash
# Build & run semua services
docker-compose up -d --build

# Seed database (setelah container running)
docker exec lelangku-backend node prisma/seed.js
```

Buka http://localhost

## 📋 Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@lelangku.id | password123 |
| Seller | seller@lelangku.id | password123 |
| Seller 2 | seller2@lelangku.id | password123 |
| Bidder | bidder@lelangku.id | password123 |
| Bidder 2 | bidder2@lelangku.id | password123 |

## 🏗️ Arsitektur

```
┌──────────────────────────────────────┐
│          Frontend (React/Vite)        │
│  - Code-splitting per halaman         │
│  - WebSocket client (Socket.IO)       │
│  - Local state sync dari server       │
└──────────────┬───────────────────────┘
               │ REST API + WebSocket
┌──────────────▼───────────────────────┐
│     Backend (Express + Socket.IO)     │
│  - Auth Service (JWT)                 │
│  - Bid Engine (server-authoritative)  │
│  - Auction Timer Service              │
│  - Notification Service               │
│  - Invoice/Checkout Service           │
└──────────────┬───────────────────────┘
               │
    ┌──────────┼──────────┐
    ▼          ▼          ▼
PostgreSQL   Redis    File Storage
(Prisma)   (Cache)    (Uploads)
```

## 📁 Struktur Project

```
lelangku/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema
│   │   └── seed.js            # Seed data
│   ├── src/
│   │   ├── config/            # App & DB config
│   │   ├── middleware/        # Auth & upload middleware
│   │   ├── routes/            # API routes
│   │   ├── services/          # Business logic (bid, notification)
│   │   ├── socket/            # WebSocket handlers
│   │   ├── utils/             # Helper functions
│   │   └── index.js           # Entry point
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── context/           # React context (auth)
│   │   ├── hooks/             # Custom hooks
│   │   ├── pages/             # Page components
│   │   ├── services/          # API & Socket services
│   │   ├── utils/             # Formatting utilities
│   │   ├── App.jsx            # Router & layout
│   │   └── main.jsx           # Entry point
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## ⚡ Business Rules

1. **Bid Minimum** = harga tertinggi + increment minimum
2. **Anti-Snipe Window**: 60 detik sebelum berakhir
3. **Perpanjangan Otomatis**: +120 detik per bid dalam jendela anti-snipe
4. **Proxy Bid**: hanya menaikkan sebesar increment minimum
5. **Tie-breaking**: timestamp server sebagai penentu
6. **Bid tidak dapat dibatalkan** setelah terkonfirmasi

## 📊 Bid Increment Table (IDR)

| Harga Saat Ini | Increment Minimum |
|---------------|-------------------|
| < 100.000 | Rp 5.000 |
| 100.000 - 500.000 | Rp 10.000 |
| 500.000 - 1.000.000 | Rp 25.000 |
| 1.000.000 - 5.000.000 | Rp 50.000 |
| 5.000.000 - 10.000.000 | Rp 100.000 |
| 10.000.000 - 50.000.000 | Rp 250.000 |
| 50.000.000 - 100.000.000 | Rp 500.000 |
| > 100.000.000 | Rp 1.000.000 |

## 📝 License

MIT