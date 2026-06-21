const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({ where: { slug: 'elektronik' }, update: {}, create: { name: 'Elektronik', slug: 'elektronik', description: 'Gadget, smartphone, laptop, dan perangkat elektronik', icon: '💻' } }),
    prisma.category.upsert({ where: { slug: 'kendaraan' }, update: {}, create: { name: 'Kendaraan', slug: 'kendaraan', description: 'Mobil, motor, kendaraan roda empat dan lainnya', icon: '🚗' } }),
    prisma.category.upsert({ where: { slug: 'properti' }, update: {}, create: { name: 'Properti', slug: 'properti', description: 'Rumah, tanah, apartemen, dan properti lainnya', icon: '🏠' } }),
    prisma.category.upsert({ where: { slug: 'fashion' }, update: {}, create: { name: 'Fashion', slug: 'fashion', description: 'Pakaian, tas, sepatu, dan aksesoris branded', icon: '👜' } }),
    prisma.category.upsert({ where: { slug: 'seni-koleksi' }, update: {}, create: { name: 'Seni & Koleksi', slug: 'seni-koleksi', description: 'Lukisan, patung, barang antik, dan koleksi langka', icon: '🎨' } }),
    prisma.category.upsert({ where: { slug: 'olahraga' }, update: {}, create: { name: 'Olahraga', slug: 'olahraga', description: 'Peralatan olahraga, memorabilia, dan perlengkapan outdoor', icon: '⚽' } }),
    prisma.category.upsert({ where: { slug: 'rumah-tangga' }, update: {}, create: { name: 'Rumah Tangga', slug: 'rumah-tangga', description: 'Furnitur, dekorasi, peralatan dapur, dan lainnya', icon: '🛋️' } }),
    prisma.category.upsert({ where: { slug: 'lainnya' }, update: {}, create: { name: 'Lainnya', slug: 'lainnya', description: 'Kategori lainnya', icon: '📦' } }),
  ]);

  // Create users
  const hashedPassword = await bcrypt.hash('password123', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@lelangku.id' },
    update: {},
    create: { email: 'admin@lelangku.id', password: hashedPassword, name: 'Admin LelangKu', role: 'ADMIN', isVerified: true, phone: '081234567890' },
  });

  const seller1 = await prisma.user.upsert({
    where: { email: 'seller@lelangku.id' },
    update: {},
    create: { email: 'seller@lelangku.id', password: hashedPassword, name: 'Budi Santoso', role: 'SELLER', isVerified: true, phone: '081234567891' },
  });

  const seller2 = await prisma.user.upsert({
    where: { email: 'seller2@lelangku.id' },
    update: {},
    create: { email: 'seller2@lelangku.id', password: hashedPassword, name: 'Siti Rahayu', role: 'SELLER', isVerified: true, phone: '081234567892' },
  });

  const bidder1 = await prisma.user.upsert({
    where: { email: 'bidder@lelangku.id' },
    update: {},
    create: { email: 'bidder@lelangku.id', password: hashedPassword, name: 'Andi Wijaya', role: 'BIDDER', isVerified: true, phone: '081234567893' },
  });

  const bidder2 = await prisma.user.upsert({
    where: { email: 'bidder2@lelangku.id' },
    update: {},
    create: { email: 'bidder2@lelangku.id', password: hashedPassword, name: 'Dewi Lestari', role: 'BIDDER', isVerified: true, phone: '081234567894' },
  });

  // Create sample lots
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const sixHoursLater = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const twoDaysLater = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const lots = [
    {
      title: 'iPhone 15 Pro Max 256GB - Natural Titanium',
      description: 'iPhone 15 Pro Max 256GB warna Natural Titanium. Kondisi baru, masih tersegel. Garansi resmi Apple Indonesia 1 tahun. Kelengkapan fullset: kabel USB-C, stiker Apple, buku panduan.',
      slug: 'iphone-15-pro-max-256gb',
      startingPrice: 15000000,
      currentPrice: 15000000,
      buyNowPrice: 19000000,
      bidIncrement: 250000,
      reservePrice: 17000000,
      startTime: oneHourAgo,
      endTime: sixHoursLater,
      status: 'LIVE',
      sellerId: seller1.id,
      categoryId: categories[0].id,
      images: [],
    },
    {
      title: 'Toyota Avanza 1.5 G AT 2022 - Silver',
      description: 'Toyota Avanza 1.5 G AT tahun 2022, warna silver metalik. Kilometer 25.000, service record lengkap di dealer resmi. Pajak hidup, kondisi sangat terawat. BPKB dan STNK lengkap.',
      slug: 'toyota-avanza-15g-at-2022',
      startingPrice: 180000000,
      currentPrice: 180000000,
      bidIncrement: 1000000,
      reservePrice: 200000000,
      startTime: oneHourAgo,
      endTime: twoDaysLater,
      status: 'LIVE',
      sellerId: seller1.id,
      categoryId: categories[1].id,
      images: [],
    },
    {
      title: 'Lukisan Minyak Abstrak - "Harmony" oleh S. Sudjojono',
      description: 'Lukisan cat minyak asli karya S. Sudjojono, berjudul "Harmony". Ukuran 80x120cm, sudah diframing dengan bingkai kayu jati premium. Disertai sertifikat keaslian dari galeri.',
      slug: 'lukisan-minyak-abstrak-harmony',
      startingPrice: 50000000,
      currentPrice: 50000000,
      bidIncrement: 2500000,
      reservePrice: 75000000,
      startTime: oneHourAgo,
      endTime: threeDaysLater,
      status: 'LIVE',
      sellerId: seller2.id,
      categoryId: categories[4].id,
      images: [],
    },
    {
      title: 'MacBook Pro M3 14" - 18GB/512GB',
      description: 'MacBook Pro M3 14 inch, RAM 18GB, SSD 512GB. Warna Space Black. Pembelian Januari 2026, kondisi seperti baru. Garansi AppleCare+ aktif hingga Januari 2028.',
      slug: 'macbook-pro-m3-14-18-512',
      startingPrice: 20000000,
      currentPrice: 20000000,
      buyNowPrice: 27000000,
      bidIncrement: 500000,
      startTime: oneHourAgo,
      endTime: sixHoursLater,
      status: 'LIVE',
      sellerId: seller2.id,
      categoryId: categories[0].id,
      images: [],
    },
    {
      title: 'Apartemen Sudirman Park - 2BR Fully Furnished',
      description: 'Unit apartemen Sudirman Park, Jakarta Pusat. Tipe 2 bedroom, lantai 22, view city. Luas 65m2, fully furnished dengan perabotan premium. Akses langsung ke MRT.',
      slug: 'apartemen-sudirman-park-2br',
      startingPrice: 800000000,
      currentPrice: 800000000,
      bidIncrement: 10000000,
      reservePrice: 1000000000,
      startTime: tomorrow,
      endTime: threeDaysLater,
      status: 'SCHEDULED',
      sellerId: seller1.id,
      categoryId: categories[2].id,
      images: [],
    },
    {
      title: 'Sneakers Nike Air Jordan 1 Retro High OG "Chicago"',
      description: 'Nike Air Jordan 1 Retro High OG colorway "Chicago" (2025 Re-Release). Ukuran US 10 / EU 44. BNIB (Brand New In Box), belum pernah dipakai. Termasuk extra lace dan hang tag.',
      slug: 'nike-air-jordan-1-chicago',
      startingPrice: 3000000,
      currentPrice: 3000000,
      buyNowPrice: 5500000,
      bidIncrement: 100000,
      startTime: oneHourAgo,
      endTime: sixHoursLater,
      status: 'LIVE',
      sellerId: seller2.id,
      categoryId: categories[3].id,
      images: [],
    },
  ];

  for (const lotData of lots) {
    const existing = await prisma.lot.findUnique({ where: { slug: lotData.slug } });
    if (!existing) {
      await prisma.lot.create({ data: lotData });
    }
  }

  console.log('✅ Seed completed!');
  console.log(`
  📋 Accounts created:
  ├── Admin:   admin@lelangku.id / password123
  ├── Seller:  seller@lelangku.id / password123
  ├── Seller:  seller2@lelangku.id / password123
  ├── Bidder:  bidder@lelangku.id / password123
  └── Bidder:  bidder2@lelangku.id / password123
  `);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });