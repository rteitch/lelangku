import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect(token) {
    if (this.socket?.connected) return;

    this.socket = io(window.location.origin, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
      timeout: 10000,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket.id);
      // Join personal notification channel
      if (token) this.socket.emit('user:join');
    });

    this.socket.on('connect_error', (err) => {
      console.warn('Socket connection error:', err.message);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // Lot room management
  joinLot(lotId) {
    this.socket?.emit('lot:join', lotId);
  }

  leaveLot(lotId) {
    this.socket?.emit('lot:leave', lotId);
  }

  // Place bid via WebSocket
  placeBid(lotId, amount) {
    this.socket?.emit('bid:place', { lotId, amount });
  }

  // Set proxy bid
  setProxyBid(lotId, maxAmount) {
    this.socket?.emit('bid:proxy', { lotId, maxAmount });
  }

  // Request time sync
  requestTime(lotId) {
    this.socket?.emit('lot:time', lotId);
  }

  // Subscribe to events
  on(event, callback) {
    this.socket?.on(event, callback);
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    this.socket?.off(event, callback);
    const cbs = this.listeners.get(event);
    if (cbs) {
      const idx = cbs.indexOf(callback);
      if (idx > -1) cbs.splice(idx, 1);
    }
  }

  get connected() {
    return this.socket?.connected || false;
  }
}

export const socketService = new SocketService();
export default socketService;