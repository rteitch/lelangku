const express = require('express');
const { prisma } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all categories (public)
router.get('/', async (req, res) => {
  try {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      include: { _count: { select: { lots: true } } },
      orderBy: { name: 'asc' },
    });
    res.json(categories);
  } catch (err) {
    console.error('Get categories error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Create category (admin)
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, description, icon } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama kategori wajib diisi' });

    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^\w\-]/g, '');

    const category = await prisma.category.create({
      data: { name, slug, description, icon },
    });
    res.status(201).json(category);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Kategori sudah ada' });
    }
    console.error('Create category error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

// Update category (admin)
router.put('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { name, description, icon, isActive } = req.body;
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: { ...(name && { name, slug: name.toLowerCase().replace(/\s+/g, '-') }), ...(description !== undefined && { description }), ...(icon !== undefined && { icon }), ...(isActive !== undefined && { isActive }) },
    });
    res.json(category);
  } catch (err) {
    console.error('Update category error:', err);
    res.status(500).json({ error: 'Terjadi kesalahan server' });
  }
});

module.exports = router;