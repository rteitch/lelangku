const express = require('express');
const { prisma } = require('../config/database');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { compressImage } = require('../middleware/upload');
const { generateSlug, getBidIncrement } = require('../utils/helpers');
const config = require('../config');

const router = express.Router();

// Public: Get all lots with search, filter, pagination
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      search, category, status, minPrice, maxPrice,
      sort = 'endTime', order = 'asc',
      page = 1, limit = 20,
    } = req.query;

    const where = { isActive: true };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category) where.category = { slug: category };
    if (status) {
      where.status = status.toUpperCase();
    } else {
      where.status = { in: ['LIVE', 'SCHEDULED'] };
    }
    if (minPrice) where.currentPrice = { ...where.currentPrice, gte: parseFloat(minPrice) };
    if (maxPrice) where.currentPrice = { ...where.currentPrice, lte: parseFloat(maxPrice) };

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const orderBy = {};
    if (sort === 'endTime') orderBy.endTime = order;
    else if (sort === 'price') orderBy.currentPrice = order;
    else if (sort === 'bids') orderBy.totalBids = order;
    else if (sort === 'newest') orderBy.createdAt = 'desc';
    else orderBy.endTime = 'asc';

    const [lots, total] = await Promise.all([
      prisma.lot.findMany({
        where,
        orderBy,
        skip,
        take: parseInt(limit),
        include: {
          category: { select: { name: true, slug: true } },
          seller: { select: { id: true, name: true } },
          _count: { select: { bids: true, watchlist: true } },
        },
      }),
      prisma.lot.count({ where }),
    ]);

    res.json({
      lots,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    console.error('Get lots error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller: Get my lots
router.get('/seller/my-lots', authenticate, authorize('SELLER', 'ADMIN'), async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const where = { sellerId: req.user.id, isActive: true };
    if (status) where.status = status.toUpperCase();

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [lots, total] = await Promise.all([
      prisma.lot.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit),
        include: {
          category: { select: { name: true } },
          _count: { select: { bids: true, watchlist: true } },
        },
      }),
      prisma.lot.count({ where }),
    ]);

    res.json({ lots, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } });
  } catch (err) {
    console.error('Get seller lots error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller Analytics
router.get('/seller/analytics', authenticate, authorize('SELLER', 'ADMIN'), async (req, res) => {
  try {
    const sellerId = req.user.id;

    const [
      totalLots, liveLots, soldLots, unsoldLots,
      totalBids, totalRevenue, recentBids,
      categoryStats, monthlyStats,
    ] = await Promise.all([
      prisma.lot.count({ where: { sellerId, isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'LIVE', isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'SOLD', isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'UNSOLD', isActive: true } }),
      prisma.bid.count({ where: { lot: { sellerId } } }),
      prisma.invoice.aggregate({ where: { lot: { sellerId }, status: 'PAID' }, _sum: { totalAmount: true } }),
      prisma.bid.findMany({
        where: { lot: { sellerId } },
        orderBy: { timestamp: 'desc' },
        take: 20,
        include: {
          lot: { select: { id: true, title: true } },
          user: { select: { id: true, name: true } },
        },
      }),
      prisma.lot.groupBy({
        by: ['categoryId'],
        where: { sellerId, isActive: true },
        _count: { id: true },
        _sum: { currentPrice: true, totalBids: true },
      }),
      prisma.lot.findMany({
        where: { sellerId, isActive: true, status: { in: ['SOLD', 'UNSOLD', 'ENDED'] } },
        select: { id: true, title: true, currentPrice: true, totalBids: true, status: true, endTime: true, viewCount: true },
        orderBy: { endTime: 'desc' },
        take: 30,
      }),
    ]);

    const categoryIds = categoryStats.map((c) => c.categoryId);
    const categories = await prisma.category.findMany({ where: { id: { in: categoryIds } } });
    const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const enrichedCategories = categoryStats.map((c) => ({
      ...c,
      category: categoryMap[c.categoryId],
    }));

    res.json({
      stats: {
        totalLots,
        liveLots,
        soldLots,
        unsoldLots,
        totalBids,
        totalRevenue: totalRevenue._sum.totalAmount || 0,
        avgBidsPerLot: totalLots > 0 ? Math.round(totalBids / totalLots) : 0,
      },
      recentBids,
      categoryStats: enrichedCategories,
      monthlyStats,
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Public: Get single lot detail
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const lot = await prisma.lot.findFirst({
      where: { OR: [{ id: req.params.id }, { slug: req.params.id }], isActive: true },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        seller: { select: { id: true, name: true } },
        bids: {
          orderBy: { timestamp: 'desc' },
          take: 50,
          include: { user: { select: { id: true, name: true } } },
        },
        _count: { select: { bids: true, watchlist: true, proxyBids: true } },
      },
    });

    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });

    // Increment view count
    prisma.lot.update({ where: { id: lot.id }, data: { viewCount: { increment: 1 } } }).catch(() => {});

    // Mask bidder names for privacy
    const maskedBids = lot.bids.map((bid) => ({
      ...bid,
      user: { id: bid.user.id, name: bid.user.id === req.user?.id ? bid.user.name : maskName(bid.user.name) },
    }));

    // Determine current user's status
    let userStatus = null;
    if (req.user) {
      const userBid = lot.bids.find((b) => b.userId === req.user.id && b.isWinning);
      userStatus = userBid ? 'LEADING' : 'OUTBID';
      const proxy = await prisma.proxyBid.findFirst({ where: { lotId: lot.id, userId: req.user.id, isActive: true } });
      userStatus = { status: userStatus, hasProxy: !!proxy, proxyMax: proxy?.maxAmount };
    }

    const bidIncrement = getBidIncrement(lot.currentPrice);
    const minimumBid = Number(lot.currentPrice) + bidIncrement;

    res.json({
      ...lot,
      bids: maskedBids,
      bidIncrement,
      minimumBid,
      userStatus,
    });
  } catch (err) {
    console.error('Get lot detail error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller: Create new lot
router.post('/', authenticate, authorize('SELLER', 'ADMIN'), upload.array('images', 8), compressImage, async (req, res) => {
  try {
    const {
      title, description, categoryId, startingPrice, reservePrice,
      buyNowPrice, startTime, endTime,
      antiSnipeWindow, antiSnipeExtend,
    } = req.body;

    if (!title || !categoryId || !startingPrice || !startTime || !endTime) {
      return res.status(400).json({ error: 'Data lot tidak lengkap' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (end <= start) {
      return res.status(400).json({ error: 'Waktu berakhir harus setelah waktu mulai' });
    }

    const images = req.files ? req.files.map((f) => `/uploads/${req.user.id}/${f.filename}`) : [];
    const startingPriceNum = parseFloat(startingPrice);
    const bidIncrement = getBidIncrement(startingPriceNum);

    const lot = await prisma.lot.create({
      data: {
        title,
        description: description || '',
        slug: generateSlug(title),
        images,
        startingPrice: startingPriceNum,
        currentPrice: startingPriceNum,
        reservePrice: reservePrice ? parseFloat(reservePrice) : null,
        buyNowPrice: buyNowPrice ? parseFloat(buyNowPrice) : null,
        bidIncrement,
        startTime: start,
        endTime: end,
        antiSnipeWindow: antiSnipeWindow ? parseInt(antiSnipeWindow) : config.antiSnipeWindow,
        antiSnipeExtend: antiSnipeExtend ? parseInt(antiSnipeExtend) : config.antiSnipeExtend,
        status: 'DRAFT',
        sellerId: req.user.id,
        categoryId,
      },
      include: {
        category: { select: { name: true, slug: true } },
      },
    });

    res.status(201).json(lot);
  } catch (err) {
    console.error('Create lot error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Admin: Moderate lot (approve/reject for scheduled lots)
router.put('/:id/moderate', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { approved, reason } = req.body;
    const lot = await prisma.lot.findUnique({ where: { id: req.params.id } });
    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });

    if (approved) {
      const now = new Date();
      const status = new Date(lot.startTime) <= now ? 'LIVE' : 'SCHEDULED';
      await prisma.lot.update({
        where: { id: req.params.id },
        data: { status },
      });
      // Notify seller of approval
      const notificationService = require('../services/notificationService');
      await notificationService.createNotification(
        lot.sellerId,
        'SYSTEM',
        'Lot Disetujui!',
        `Lot "${lot.title}" telah disetujui admin dan sekarang berstatus ${status}.`,
        { lotId: lot.id }
      );
      res.json({ message: 'Lot disetujui', status });
    } else {
      await prisma.lot.update({
        where: { id: req.params.id },
        data: { status: 'CANCELLED', isActive: false },
      });
      // Notify seller
      const notificationService = require('../services/notificationService');
      await notificationService.createNotification(
        lot.sellerId,
        'SYSTEM',
        'Lot Ditolak oleh Admin',
        `Lot "${lot.title}" ditolak. Alasan: ${reason || 'Tidak memenuhi syarat'}`,
        { lotId: lot.id }
      );
      res.json({ message: 'Lot ditolak' });
    }
  } catch (err) {
    console.error('Moderate lot error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller: Get single lot for editing
router.get('/:id/edit', authenticate, async (req, res) => {
  try {
    const lot = await prisma.lot.findUnique({
      where: { id: req.params.id },
      include: { category: { select: { id: true, name: true } } },
    });
    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });
    if (lot.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Akses ditolak' });
    }
    res.json(lot);
  } catch (err) {
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller: Update lot
router.put('/:id', authenticate, authorize('SELLER', 'ADMIN'), async (req, res) => {
  try {
    const lot = await prisma.lot.findUnique({ where: { id: req.params.id } });
    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });
    if (lot.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Anda bukan pemilik lot ini' });
    }
    if (lot.totalBids > 0) {
      return res.status(400).json({ error: 'Lot yang sudah ada bid tidak dapat diubah' });
    }

    const { title, description, categoryId, startingPrice, reservePrice, buyNowPrice, startTime, endTime } = req.body;

    const updated = await prisma.lot.update({
      where: { id: req.params.id },
      data: {
        ...(title && { title, slug: generateSlug(title) }),
        ...(description !== undefined && { description }),
        ...(categoryId && { categoryId }),
        ...(startingPrice && { startingPrice: parseFloat(startingPrice), currentPrice: parseFloat(startingPrice) }),
        ...(reservePrice !== undefined && { reservePrice: reservePrice ? parseFloat(reservePrice) : null }),
        ...(buyNowPrice !== undefined && { buyNowPrice: buyNowPrice ? parseFloat(buyNowPrice) : null }),
        ...(startTime && { startTime: new Date(startTime) }),
        ...(endTime && { endTime: new Date(endTime) }),
      },
    });
    res.json(updated);
  } catch (err) {
    console.error('Update lot error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Seller: Delete lot (soft delete)
router.delete('/:id', authenticate, authorize('SELLER', 'ADMIN'), async (req, res) => {
  try {
    const lot = await prisma.lot.findUnique({ where: { id: req.params.id } });
    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });
    if (lot.sellerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Anda bukan pemilik lot ini' });
    }
    if (lot.totalBids > 0 && lot.status === 'LIVE') {
      return res.status(400).json({ error: 'Lot live dengan bid aktif tidak dapat dihapus' });
    }

    await prisma.lot.update({ where: { id: req.params.id }, data: { isActive: false, status: 'CANCELLED' } });
    res.json({ message: 'Lot berhasil dihapus' });
  } catch (err) {
    console.error('Delete lot error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Buy Now - instant purchase
router.post('/:id/buy-now', authenticate, async (req, res) => {
  try {
    const lot = await prisma.lot.findUnique({
      where: { id: req.params.id },
      include: { seller: { select: { id: true } } },
    });

    if (!lot) return res.status(404).json({ error: 'Lot tidak ditemukan' });
    if (lot.status !== 'LIVE') return res.status(400).json({ error: 'Lelang tidak sedang berlangsung' });
    if (!lot.buyNowPrice) return res.status(400).json({ error: 'Lot ini tidak memiliki opsi Beli Langsung' });
    if (lot.sellerId === req.user.id) return res.status(400).json({ error: 'Penjual tidak bisa membeli barang sendiri' });

    const { paymentMethod } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      const currentLot = await tx.lot.findUnique({ where: { id: req.params.id } });
      if (currentLot.status !== 'LIVE') throw new Error('Lelang sudah berakhir');

      const buyNowAmount = Number(currentLot.buyNowPrice);
      const adminFee = Math.round(buyNowAmount * 0.05);
      const totalAmount = buyNowAmount + adminFee;

      // Mark previous winning bid as not winning
      await tx.bid.updateMany({
        where: { lotId: req.params.id, isWinning: true },
        data: { isWinning: false },
      });

      // Create buy-now bid
      const bid = await tx.bid.create({
        data: {
          amount: buyNowAmount,
          isAutoBid: false,
          isWinning: true,
          userId: req.user.id,
          lotId: req.params.id,
        },
      });

      // Update lot status
      await tx.lot.update({
        where: { id: req.params.id },
        data: {
          currentPrice: buyNowAmount,
          status: 'SOLD',
          winnerId: req.user.id,
          totalBids: { increment: 1 },
        },
      });

      // Generate invoice
      const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 3);

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          amount: buyNowAmount,
          adminFee,
          totalAmount,
          dueDate,
          lotId: req.params.id,
          userId: req.user.id,
        },
      });

      return { bid, invoice, buyNowAmount, totalAmount };
    });

    res.json({
      message: 'Berhasil membeli langsung!',
      bid: result.bid,
      invoice: result.invoice,
      totalAmount: result.totalAmount,
    });
  } catch (err) {
    console.error('Buy now error:', err);
    res.status(500).json({ error: err.message || 'Terjadi kesalahan server' });
  }
});

// Seller Analytics
router.get('/seller/analytics', authenticate, authorize('SELLER', 'ADMIN'), async (req, res) => {
  try {
    const sellerId = req.user.id;

    const [
      totalLots, liveLots, soldLots, unsoldLots,
      totalBids, totalRevenue, recentBids,
      categoryStats, monthlyStats,
    ] = await Promise.all([
      prisma.lot.count({ where: { sellerId, isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'LIVE', isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'SOLD', isActive: true } }),
      prisma.lot.count({ where: { sellerId, status: 'UNSOLD', isActive: true } }),
      prisma.bid.count({ where: { lot: { sellerId } } }),
      prisma.invoice.aggregate({ where: { lot: { sellerId }, status: 'PAID' }, _sum: { totalAmount: true } }),
      prisma.bid.findMany({
        where: { lot: { sellerId } },
        orderBy: { timestamp: 'desc' },
        take: 20,
        include: {
          lot: { select: { id: true, title: true } },
          user: { select: { id: true, name: true } },
        },
      }),
      prisma.lot.groupBy({
        by: ['categoryId'],
        where: { sellerId, isActive: true },
        _count: { id: true },
        _sum: { currentPrice: true, totalBids: true },
      }),
      prisma.lot.findMany({
        where: { sellerId, isActive: true, status: { in: ['SOLD', 'UNSOLD', 'ENDED'] } },
        select: { id: true, title: true, currentPrice: true, totalBids: true, status: true, endTime: true, viewCount: true },
        orderBy: { endTime: 'desc' },
        take: 30,
      }),
    ]);

    // Enrich category stats with names
    const categoryIds = categoryStats.map((c) => c.categoryId);
    const categories = await prisma.category.findMany({ where: { id: { in: categoryIds } } });
    const categoryMap = Object.fromEntries(categories.map((c) => [c.id, c]));
    const enrichedCategories = categoryStats.map((c) => ({
      ...c,
      category: categoryMap[c.categoryId],
    }));

    res.json({
      stats: {
        totalLots,
        liveLots,
        soldLots,
        unsoldLots,
        totalBids,
        totalRevenue: totalRevenue._sum.totalAmount || 0,
        avgBidsPerLot: totalLots > 0 ? Math.round(totalBids / totalLots) : 0,
      },
      recentBids,
      categoryStats: enrichedCategories,
      monthlyStats,
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

function maskName(name) {
  if (!name || name.length <= 2) return '***';
  return name.charAt(0) + '***' + name.charAt(name.length - 1);
}

module.exports = router;
