const { prisma } = require('../config/database');
const { redis } = require('../config/database');
const { getBidIncrement, maskBidderName } = require('../utils/helpers');
const notificationService = require('./notificationService');
const config = require('../config');

class BidService {
  /**
   * Place a bid on a lot. This is the core engine.
   * Returns { success, bid, broadcast } or { success: false, error }
   * Uses a transaction to ensure atomicity and fair ordering.
   */
  async placeBid(lotId, userId, bidAmount, isAutoBid = false) {
    const lot = await prisma.lot.findUnique({
      where: { id: lotId },
      include: {
        bids: { orderBy: { timestamp: 'desc' }, take: 1 },
        seller: { select: { id: true, name: true } },
      },
    });

    if (!lot) return { success: false, error: 'Lot tidak ditemukan' };
    if (lot.status !== 'LIVE') return { success: false, error: 'Lelang tidak sedang berlangsung' };
    if (new Date() >= new Date(lot.endTime)) return { success: false, error: 'Lelang sudah berakhir' };
    if (lot.sellerId === userId) return { success: false, error: 'Penjual tidak bisa menawar barang sendiri' };

    const currentPrice = Number(lot.currentPrice);
    const bidIncrement = getBidIncrement(currentPrice);
    const minimumBid = currentPrice + bidIncrement;

    if (Number(bidAmount) < minimumBid) {
      return { success: false, error: `Bid minimum adalah ${minimumBid}` };
    }

    // Execute bid in a transaction for atomicity
    const result = await prisma.$transaction(async (tx) => {
      // Re-check lot status inside transaction (prevent race condition)
      const currentLot = await tx.lot.findUnique({ where: { id: lotId } });
      if (currentLot.status !== 'LIVE') {
        throw new Error('Lelang sudah berakhir');
      }
      if (Number(currentLot.currentPrice) >= Number(bidAmount)) {
        throw new Error('Bid sudah tersaingi oleh bidder lain');
      }

      const serverTimestamp = new Date();

      // Mark previous winning bid as not winning
      await tx.bid.updateMany({
        where: { lotId, isWinning: true },
        data: { isWinning: false },
      });

      // Create the new bid
      const bid = await tx.bid.create({
        data: {
          amount: bidAmount,
          timestamp: serverTimestamp,
          isAutoBid,
          isWinning: true,
          userId,
          lotId,
        },
        include: { user: { select: { id: true, name: true } } },
      });

      // Update lot current price and total bids
      let newEndTime = currentLot.endTime;
      const now = new Date();
      const endTime = new Date(currentLot.endTime);
      const timeRemaining = (endTime - now) / 1000;

      // Anti-sniping: extend if bid comes in the anti-snipe window
      if (timeRemaining > 0 && timeRemaining <= currentLot.antiSnipeWindow) {
        newEndTime = new Date(endTime.getTime() + currentLot.antiSnipeExtend * 1000);
      }

      await tx.lot.update({
        where: { id: lotId },
        data: {
          currentPrice: bidAmount,
          totalBids: { increment: 1 },
          ...(newEndTime.getTime() !== endTime.getTime() && { endTime: newEndTime }),
        },
      });

      return { bid, newEndTime, previousPrice: currentPrice, antiSnipeTriggered: newEndTime.getTime() !== endTime.getTime() };
    });

    // After successful bid, handle proxy bids from other users
    await this.handleProxyBids(lotId, userId, Number(bidAmount));

    // Cache the latest price
    try {
      await redis.set(`lot:${lotId}:price`, bidAmount.toString(), 'EX', 3600);
    } catch (_) {}

    return {
      success: true,
      bid: result.bid,
      broadcast: {
        lotId,
        bidId: result.bid.id,
        amount: Number(bidAmount),
        bidderName: maskBidderName(result.bid.user.name),
        bidderId: result.bid.user.id,
        timestamp: result.bid.timestamp,
        totalBids: result.bid.lot?.totalBids || 0,
        isAutoBid: result.bid.isAutoBid,
        newEndTime: result.newEndTime,
        antiSnipeTriggered: result.antiSnipeTriggered,
        previousPrice: result.previousPrice,
      },
    };
  }

  /**
   * Handle proxy bids from other users when a new bid is placed.
   */
  async handleProxyBids(lotId, triggeringUserId, newPrice) {
    const proxyBids = await prisma.proxyBid.findMany({
      where: {
        lotId,
        isActive: true,
        userId: { not: triggeringUserId },
      },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { maxAmount: 'desc' },
    });

    for (const proxy of proxyBids) {
      const maxAmount = Number(proxy.maxAmount);
      const currentPrice = Number(newPrice);
      const bidIncrement = getBidIncrement(currentPrice);
      const autoBidAmount = currentPrice + bidIncrement;

      if (autoBidAmount <= maxAmount) {
        // Place auto-bid
        try {
          const result = await this.placeBid(lotId, proxy.userId, autoBidAmount, true);
          if (result.success) {
            // Notify the proxy bid owner
            await notificationService.createNotification(proxy.userId, 'BID_CONFIRMED', 'Auto-Bid Berhasil', `Sistem otomatis menawar Rp ${autoBidAmount.toLocaleString('id-ID')} untuk Anda`, { lotId });
            break; // Only one auto-bid per trigger cycle
          }
        } catch (err) {
          console.error(`Proxy bid failed for user ${proxy.userId}:`, err.message);
        }
      } else {
        // Proxy bid reached max, deactivate and notify
        await prisma.proxyBid.update({
          where: { id: proxy.id },
          data: { isActive: false },
        });
        await notificationService.createNotification(
          proxy.userId,
          'OUTBID',
          'Auto-Bid Mencapai Batas Maksimum',
          `Auto-bid Anda untuk lot ini sudah mencapai batas maksimum Rp ${maxAmount.toLocaleString('id-ID')} dan telah tersaingi. Silakan pasang bid manual jika ingin tetap bersaing.`,
          { lotId }
        );
      }
    }
  }

  /**
   * Set a proxy (max) bid for a user on a lot.
   */
  async setProxyBid(lotId, userId, maxAmount) {
    const lot = await prisma.lot.findUnique({ where: { id: lotId } });
    if (!lot || lot.status !== 'LIVE') return { success: false, error: 'Lelang tidak aktif' };

    const currentPrice = Number(lot.currentPrice);
    const bidIncrement = getBidIncrement(currentPrice);
    const minimumBid = currentPrice + bidIncrement;

    if (Number(maxAmount) < minimumBid) {
      return { success: false, error: `Bid maksimum harus minimal ${minimumBid}` };
    }

    // Upsert proxy bid
    await prisma.proxyBid.upsert({
      where: { userId_lotId: { userId, lotId } },
      update: { maxAmount, isActive: true },
      create: { userId, lotId, maxAmount },
    });

    // If current user is not winning, place a bid immediately
    const currentWinningBid = await prisma.bid.findFirst({
      where: { lotId, isWinning: true },
    });

    if (!currentWinningBid || currentWinningBid.userId !== userId) {
      // Place initial proxy bid
      const initialBid = Math.min(Number(maxAmount), minimumBid);
      await this.placeBid(lotId, userId, initialBid, true);
    }

    return { success: true, message: 'Auto-Bid berhasil diatur' };
  }

  /**
   * Check and close expired auctions.
   */
  async closeExpiredAuctions() {
    const now = new Date();
    const expiredLots = await prisma.lot.findMany({
      where: { status: 'LIVE', endTime: { lte: now } },
      include: {
        bids: { where: { isWinning: true }, take: 1, include: { user: true } },
      },
    });

    for (const lot of expiredLots) {
      const winningBid = lot.bids[0];
      const reservePrice = lot.reservePrice ? Number(lot.reservePrice) : 0;
      const reserveMet = !lot.reservePrice || (winningBid && Number(winningBid.amount) >= reservePrice);

      if (winningBid && reserveMet) {
        await prisma.lot.update({
          where: { id: lot.id },
          data: { status: 'SOLD', winnerId: winningBid.userId },
        });

        // Generate invoice
        await this.generateInvoice(lot, winningBid);

        // Notify winner
        await notificationService.createNotification(
          winningBid.userId,
          'AUCTION_WON',
          '🎉 Selamat! Anda Memenangkan Lelang',
          `Anda memenangkan "${lot.title}" dengan harga Rp ${Number(winningBid.amount).toLocaleString('id-ID')}`,
          { lotId: lot.id }
        );
      } else {
        await prisma.lot.update({
          where: { id: lot.id },
          data: { status: 'UNSOLD' },
        });
      }
    }

    return expiredLots.length;
  }

  /**
   * Auto-start scheduled auctions.
   */
  async startScheduledAuctions() {
    const now = new Date();
    const result = await prisma.lot.updateMany({
      where: { status: 'SCHEDULED', startTime: { lte: now } },
      data: { status: 'LIVE' },
    });
    return result.count;
  }

  /**
   * Generate invoice for winning bid.
   */
  async generateInvoice(lot, winningBid) {
    const amount = Number(winningBid.amount);
    const adminFee = Math.round(amount * (config.adminFeePercent / 100));
    const totalAmount = amount + adminFee;

    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 3); // 3 days to pay

    await prisma.invoice.create({
      data: {
        invoiceNumber,
        amount,
        adminFee,
        totalAmount,
        dueDate,
        lotId: lot.id,
        userId: winningBid.userId,
      },
    });

    await notificationService.createNotification(
      winningBid.userId,
      'INVOICE_GENERATED',
      'Invoice Pembayaran',
      `Invoice ${invoiceNumber} untuk "${lot.title}" sebesar Rp ${totalAmount.toLocaleString('id-ID')} telah diterbitkan. Jatuh tempo: ${dueDate.toLocaleDateString('id-ID')}`,
      { lotId: lot.id, invoiceNumber }
    );
  }

  /**
   * Detect shill bidding patterns for a lot.
   * Returns alerts if suspicious patterns found.
   */
  async detectShillBidding(lotId) {
    const bids = await prisma.bid.findMany({
      where: { lotId },
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { timestamp: 'asc' },
    });

    if (bids.length < 3) return [];

    const alerts = [];
    const lot = await prisma.lot.findUnique({ where: { id: lotId }, select: { sellerId: true } });
    if (!lot) return [];

    // Check 1: Seller bidding on own lot
    const sellerBids = bids.filter((b) => b.userId === lot.sellerId);
    if (sellerBids.length > 0) {
      alerts.push({
        type: 'SELLER_BIDDING',
        severity: 'HIGH',
        message: `Penjual (${sellerBids[0].user.name}) memasang ${sellerBids.length} bid pada lot sendiri`,
        bids: sellerBids.map((b) => ({ id: b.id, amount: b.amount, timestamp: b.timestamp })),
      });
    }

    // Check 2: Rapid back-and-forth between same two bidders
    const userPairs = {};
    for (let i = 1; i < bids.length; i++) {
      const prev = bids[i - 1];
      const curr = bids[i];
      if (prev.userId !== curr.userId) {
        const key = [prev.userId, curr.userId].sort().join('-');
        if (!userPairs[key]) userPairs[key] = { count: 0, users: [prev.user, curr.user] };
        userPairs[key].count++;
      }
    }
    for (const [key, pair] of Object.entries(userPairs)) {
      if (pair.count >= 5 && pair.count > bids.length * 0.4) {
        alerts.push({
          type: 'SUSPICIOUS_PATTERN',
          severity: 'MEDIUM',
          message: `Pola bidding mencurigakan: ${pair.users[0].name} dan ${pair.users[1].name} saling melampaui ${pair.count} kali`,
        });
      }
    }

    // Check 3: Bids only increasing by minimum increment repeatedly
    let minIncrementStreak = 0;
    for (let i = 1; i < bids.length; i++) {
      const diff = Number(bids[i].amount) - Number(bids[i - 1].amount);
      const expectedIncrement = getBidIncrement(bids[i - 1].amount);
      if (diff === expectedIncrement) minIncrementStreak++;
    }
    if (minIncrementStreak >= 8 && minIncrementStreak > bids.length * 0.7) {
      alerts.push({
        type: 'MIN_INCREMENT_PATTERN',
        severity: 'LOW',
        message: `${Math.round((minIncrementStreak / bids.length) * 100)}% bid hanya naik minimum increment - kemungkinan bot atau kolusi`,
      });
    }

    return alerts;
  }
}

module.exports = new BidService();
