const config = require('../config');

function getBidIncrement(currentPrice) {
  const table = config.defaultIncrementTable;
  const price = Number(currentPrice);
  for (const tier of table) {
    if (price >= tier.min && price < tier.max) {
      return tier.step;
    }
  }
  return table[table.length - 1].step;
}

function generateSlug(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '')
    + '-' + Date.now().toString(36);
}

function generateInvoiceNumber() {
  const date = new Date();
  const prefix = 'INV';
  const datePart = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${datePart}-${random}`;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(amount);
}

function maskBidderName(name) {
  if (!name || name.length <= 3) return '***';
  const visible = Math.ceil(name.length * 0.3);
  return name.substring(0, visible) + '***' + name.substring(name.length - 2);
}

function getAuctionTimeRemaining(endTime) {
  const now = new Date();
  const end = new Date(endTime);
  const diff = end - now;
  if (diff <= 0) return { expired: true, days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  return {
    expired: false,
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    total: diff,
  };
}

module.exports = {
  getBidIncrement,
  generateSlug,
  generateInvoiceNumber,
  formatCurrency,
  maskBidderName,
  getAuctionTimeRemaining,
};