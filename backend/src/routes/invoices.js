const express = require('express');
const { prisma } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get user's invoices
router.get('/', authenticate, async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      where: { userId: req.user.id },
      include: {
        lot: { select: { id: true, title: true, images: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json(invoices);
  } catch (err) {
    console.error('Get invoices error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Get single invoice
router.get('/:id', authenticate, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, userId: req.user.id },
      include: {
        lot: { select: { id: true, title: true, description: true, images: true } },
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice tidak ditemukan' });
    res.json(invoice);
  } catch (err) {
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Simulate payment (for demo purposes)
router.post('/:id/pay', authenticate, async (req, res) => {
  try {
    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, userId: req.user.id, status: 'PENDING' },
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice tidak ditemukan atau sudah dibayar' });

    const { paymentMethod } = req.body;

    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        status: 'PAID',
        paymentMethod: paymentMethod || 'Transfer Bank',
        paidAt: new Date(),
      },
    });

    res.json({ message: 'Pembayaran berhasil', invoice: updated });
  } catch (err) {
    console.error('Pay invoice error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;