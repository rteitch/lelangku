const { prisma } = require('../config/database');

class NotificationService {
  async createNotification(userId, type, title, message, data = null) {
    try {
      const notification = await prisma.notification.create({
        data: { userId, type, title, message, data },
      });
      return notification;
    } catch (err) {
      console.error('Create notification error:', err.message);
      return null;
    }
  }

  async getUserNotifications(userId, page = 1, limit = 20, unreadOnly = false) {
    const where = { userId };
    if (unreadOnly) where.isRead = false;

    const skip = (page - 1) * limit;
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { notifications, total, unreadCount, page, limit };
  }

  async markAsRead(notificationId, userId) {
    await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}

module.exports = new NotificationService();