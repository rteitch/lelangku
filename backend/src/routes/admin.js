const express = require('express');
const { prisma } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Dashboard stats
router.get('/stats', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const [
      totalUsers, totalLots, activeLots, totalBids, totalRevenue,
      recentLots, recentUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.lot.count({ where: { isActive: true } }),
      prisma.lot.count({ where: { status: 'LIVE', isActive: true } }),
      prisma.bid.count(),
      prisma.invoice.aggregate({ where: { status: 'PAID' }, _sum: { totalAmount: true } }),
      prisma.lot.findMany({ orderBy: { createdAt: 'desc' }, take: 10, include: { category: { select: { name: true } }, seller: { select: { name: true } }, _count: { select: { bids: true } } } }),
      prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } }),
    ]);

    res.json({
      stats: { totalUsers, totalLots, activeLots, totalBids, totalRevenue: totalRevenue._sum.totalAmount || 0 },
      recentLots,
      recentUsers,
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Get all users
router.get('/users', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    const where = {};
    if (role) where.role = role.toUpperCase();
    if (search) where.OR = [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }];

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [users, total] = await Promise.all([
      prisma.user.findMany({ where, skip, take: parseInt(limit), select: { id: true, email: true, name: true, phone: true, role: true, isActive: true, isVerified: true, createdAt: true, _count: { select: { bids: true, lots: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.user.count({ where }),
    ]);

    res.json({ users, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } });
  } catch (err) {
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Toggle user active status
router.put('/users/:id/toggle', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
    const updated = await prisma.user.update({ where: { id: req.params.id }, data: { isActive: !user.isActive } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Detect shill bidding on a lot
router.get('/lots/:id/shill-check', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const bidService = require('../services/bidService');
    const alerts = await bidService.detectShillBidding(req.params.id);
    const lot = await prisma.lot.findUnique({
      where: { id: req.params.id },
      select: { id: true, title: true, totalBids: true, currentPrice: true },
    });
    res.json({ lot, alerts, hasAlerts: alerts.length > 0 });
  } catch (err) {
    console.error('Shill check error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Bid audit log export (CSV)
router.get('/audit-log', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { lotId, format = 'json' } = req.query;
    const where = {};
    if (lotId) where.lotId = lotId;

    const bids = await prisma.bid.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        lot: { select: { id: true, title: true } },
      },
      orderBy: { timestamp: 'desc' },
      take: 1000,
    });

    if (format === 'csv') {
      const header = 'ID,Timestamp,Amount,User,Email,Lot,IsAutoBid,IsWinning\n';
      const rows = bids.map(b =>
        `${b.id},${b.timestamp},${b.amount},${b.user.name},${b.user.email},${b.lot.title},${b.isAutoBid},${b.isWinning}`
      ).join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=bid-audit-log.csv');
      return res.send(header + rows);
    }

    res.json({ bids, total: bids.length });
  } catch (err) {
    console.error('Audit log error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Get all lots (admin view)
router.get('/lots', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { page = 1, limit = 20, status, search } = req.query;
    const where = {};
    if (status) where.status = status.toUpperCase();
    if (search) where.OR = [{ title: { contains: search, mode: 'insensitive' } }];

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [lots, total] = await Promise.all([
      prisma.lot.findMany({ where, skip, take: parseInt(limit), include: { category: { select: { name: true } }, seller: { select: { id: true, name: true, email: true } }, _count: { select: { bids: true } } }, orderBy: { createdAt: 'desc' } }),
      prisma.lot.count({ where }),
    ]);

    res.json({ lots, pagination: { page: parseInt(page), limit: parseInt(limit), total, totalPages: Math.ceil(total / parseInt(limit)) } });
  } catch (err) {
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;