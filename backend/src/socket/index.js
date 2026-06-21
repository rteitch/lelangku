const jwt = require('jsonwebtoken');
const config = require('../config');
const bidService = require('../services/bidService');
const notificationService = require('../services/notificationService');
const { prisma } = require('../config/database');
const { getAuctionTimeRemaining } = require('../utils/helpers');

// Track connected clients per lot room
const lotRooms = new Map(); // lotId -> Set of { socketId, userId, userName }

function setupSocket(io) {
  // Authentication middleware for socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwtSecret);
        socket.user = decoded;
      } catch (err) {
        // Allow unauthenticated connections for viewing only
        socket.user = null;
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}${socket.user ? ` (user: ${socket.user.id})` : ' (anonymous)'}`);

    // Join a lot room to receive real-time updates
    socket.on('lot:join', async (lotId) => {
      socket.join(`lot:${lotId}`);

      if (!lotRooms.has(lotId)) lotRooms.set(lotId, new Set());
      lotRooms.get(lotId).add({
        socketId: socket.id,
        userId: socket.user?.id || null,
        userName: socket.user?.name || 'Anonymous',
      });

      // Send current lot state to the joining client
      try {
        const lot = await prisma.lot.findUnique({
          where: { id: lotId },
          select: {
            id: true, title: true, currentPrice: true, totalBids: true,
            status: true, endTime: true, startTime: true,
          },
        });
        if (lot) {
          const room = lotRooms.get(lotId);
          socket.emit('lot:state', {
            ...lot,
            currentPrice: Number(lot.currentPrice),
            activeViewers: room ? room.size : 0,
            timeRemaining: getAuctionTimeRemaining(lot.endTime),
          });

          // Broadcast updated viewer count to everyone in the room
          io.to(`lot:${lotId}`).emit('lot:viewers', { count: room ? room.size : 0 });
        }
      } catch (err) {
        console.error('Error sending lot state:', err.message);
      }
    });

    // Leave a lot room
    socket.on('lot:leave', (lotId) => {
      socket.leave(`lot:${lotId}`);
      removeClientFromRoom(lotId, socket.id);
      const room = lotRooms.get(lotId);
      io.to(`lot:${lotId}`).emit('lot:viewers', { count: room ? room.size : 0 });
    });

    // Place a bid via WebSocket
    socket.on('bid:place', async ({ lotId, amount }) => {
      if (!socket.user) {
        return socket.emit('bid:error', { error: 'Anda harus login untuk menawar' });
      }

      if (!lotId || !amount) {
        return socket.emit('bid:error', { error: 'Data bid tidak lengkap' });
      }

      const result = await bidService.placeBid(lotId, socket.user.id, Number(amount));

      if (result.success) {
        // Broadcast new bid to all clients watching this lot
        io.to(`lot:${lotId}`).emit('bid:new', result.broadcast);

        // Send confirmation to the bidder
        socket.emit('bid:confirmed', {
          bidId: result.bid.id,
          amount: result.broadcast.amount,
          timestamp: result.broadcast.timestamp,
        });

        // Notify the seller about the new bid
        const lotInfo = await prisma.lot.findUnique({ where: { id: lotId }, select: { sellerId: true, title: true } });
        if (lotInfo && lotInfo.sellerId !== socket.user.id) {
          notificationService.createNotification(
            lotInfo.sellerId, 'BID_CONFIRMED',
            'Bid Baru pada Lot Anda',
            `Bid baru ${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(result.broadcast.amount)} pada "${lotInfo.title}"`,
            { lotId }
          );
          io.to(`user:${lotInfo.sellerId}`).emit('notification:new', {
            type: 'BID_CONFIRMED', title: 'Bid Baru!', lotId,
          });
        }

        // Notify outbid users
        const previousBids = await prisma.bid.findMany({
          where: { lotId, isWinning: false, userId: { not: socket.user.id } },
          distinct: ['userId'],
          orderBy: { timestamp: 'desc' },
        });

        const outbidUserIds = [...new Set(previousBids.map(b => b.userId))];
        for (const uid of outbidUserIds) {
          notificationService.createNotification(
            uid, 'OUTBID',
            'Anda Telah Disaingi!',
            `Seseorang menawar lebih tinggi (${new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(result.broadcast.amount)})`,
            { lotId }
          );

          // Push to socket if user is connected
          io.to(`user:${uid}`).emit('notification:new', {
            type: 'OUTBID',
            title: 'Anda Telah Disaingi!',
            lotId,
          });
        }

        // If anti-snipe was triggered, notify all viewers
        if (result.broadcast.antiSnipeTriggered) {
          io.to(`lot:${lotId}`).emit('lot:extended', {
            lotId,
            newEndTime: result.broadcast.newEndTime,
            message: 'Anti-Snipe: Lelang diperpanjang!',
          });
        }
      } else {
        socket.emit('bid:error', { error: result.error });
      }
    });

    // Set proxy bid via WebSocket
    socket.on('bid:proxy', async ({ lotId, maxAmount }) => {
      if (!socket.user) {
        return socket.emit('bid:error', { error: 'Anda harus login' });
      }

      const result = await bidService.setProxyBid(lotId, socket.user.id, Number(maxAmount));
      if (result.success) {
        socket.emit('bid:proxy-set', { lotId, maxAmount: Number(maxAmount) });
      } else {
        socket.emit('bid:error', { error: result.error });
      }
    });

    // Timer sync: client requests server time for a lot
    socket.on('lot:time', async (lotId) => {
      try {
        const lot = await prisma.lot.findUnique({
          where: { id: lotId },
          select: { endTime: true, startTime: true, status: true },
        });
        if (lot) {
          socket.emit('lot:time', {
            lotId,
            serverTime: new Date().toISOString(),
            endTime: lot.endTime,
            startTime: lot.startTime,
            status: lot.status,
            timeRemaining: getAuctionTimeRemaining(lot.endTime),
          });
        }
      } catch (err) {
        console.error('Timer sync error:', err.message);
      }
    });

    // User joins their personal notification channel
    socket.on('user:join', () => {
      if (socket.user) {
        socket.join(`user:${socket.user.id}`);
      }
    });

    // Disconnect
    socket.on('disconnect', () => {
      // Remove from all lot rooms
      for (const [lotId, clients] of lotRooms.entries()) {
        for (const client of clients) {
          if (client.socketId === socket.id) {
            clients.delete(client);
            io.to(`lot:${lotId}`).emit('lot:viewers', { count: clients.size });
            break;
          }
        }
        if (clients.size === 0) lotRooms.delete(lotId);
      }
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  // Periodic timer: check auctions that need to be closed + ending soon alerts
  setInterval(async () => {
    try {
      const closed = await bidService.closeExpiredAuctions();
      if (closed > 0) {
        console.log(`Closed ${closed} expired auctions`);
      }
      const started = await bidService.startScheduledAuctions();
      if (started > 0) {
        console.log(`Started ${started} scheduled auctions`);
      }
    } catch (err) {
      console.error('Auction timer error:', err.message);
    }
  }, 2000);

  // Lot ending soon notification (every 30 seconds)
  setInterval(async () => {
    try {
      const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000);
      const now = new Date();
      const endingSoonLots = await prisma.lot.findMany({
        where: {
          status: 'LIVE',
          endTime: { gte: now, lte: fiveMinutesFromNow },
        },
        select: { id: true, title: true, endTime: true },
      });

      for (const lot of endingSoonLots) {
        const timeLeft = Math.round((new Date(lot.endTime) - now) / 1000);
        if (timeLeft > 0 && timeLeft <= 300) {
          io.to(`lot:${lot.id}`).emit('lot:ending-soon', {
            lotId: lot.id,
            title: lot.title,
            endTime: lot.endTime,
            secondsLeft: timeLeft,
          });
        }
      }
    } catch (err) {
      console.error('Ending soon check error:', err.message);
    }
  }, 30000);

  return io;
}

function removeClientFromRoom(lotId, socketId) {
  const room = lotRooms.get(lotId);
  if (room) {
    for (const client of room) {
      if (client.socketId === socketId) {
        room.delete(client);
        break;
      }
    }
    if (room.size === 0) lotRooms.delete(lotId);
  }
}

module.exports = { setupSocket };