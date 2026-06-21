const express = require('express');
const { prisma } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get user's watchlist
router.get('/', authenticate, async (req, res) => {
  try {
    const watchlist = await prisma.watchlist.findMany({
      where: { userId: req.user.id },
      include: {
        lot: {
          include: {
            category: { select: { name: true, slug: true } },
            _count: { select: { bids: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(watchlist);
  } catch (err) {
    console.error('Get watchlist error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Toggle watchlist (add/remove)
router.post('/toggle', authenticate, async (req, res) => {
  try {
    const { lotId } = req.body;
    if (!lotId) return res.status(400).json({ error: 'Lot ID diperlukan' });

    const existing = await prisma.watchlist.findFirst({
      where: { userId: req.user.id, lotId },
    });

    if (existing) {
      await prisma.watchlist.delete({ where: { id: existing.id } });
      res.json({ watched: false, message: 'Dihapus dari watchlist' });
    } else {
      await prisma.watchlist.create({ data: { userId: req.user.id, lotId } });
      res.json({ watched: true, message: 'Ditambahkan ke watchlist' });
    }
  } catch (err) {
    console.error('Toggle watchlist error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;