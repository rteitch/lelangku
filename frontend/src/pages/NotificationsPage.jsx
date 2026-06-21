import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatRelativeTime } from '../utils/format';
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  async function fetchNotifications() {
    try {
      const data = await api.getNotifications({ limit: 50 });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      toast.error('Gagal memuat notifikasi');
    } finally {
      setLoading(false);
    }
  }

  async function markAsRead(id) {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, isRead: true } : n));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (_) {}
  }

  async function markAllAsRead() {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('Semua notifikasi ditandai sudah dibaca');
    } catch (err) {
      toast.error('Gagal');
    }
  }

  const typeIcons = {
    OUTBID: '⚠️',
    BID_CONFIRMED: '✅',
    AUCTION_WON: '🎉',
    AUCTION_ENDING: '⏰',
    AUCTION_EXTENDED: '🔄',
    PAYMENT_REMINDER: '💳',
    INVOICE_GENERATED: '📄',
    SYSTEM: 'ℹ️',
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Bell className="w-6 h-6" /> Notifikasi
          </h1>
          {unreadCount > 0 && <p className="text-sm text-gray-500 mt-1">{unreadCount} belum dibaca</p>}
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllAsRead} className="btn-outline btn-sm text-sm flex items-center gap-1">
            <CheckCheck className="w-4 h-4" /> Tandai Semua Dibaca
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Memuat...</div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-12">
          <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Belum ada notifikasi</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`card p-4 flex items-start gap-3 transition-colors ${!notif.isRead ? 'bg-primary-50/50 border-primary-100' : ''}`}
            >
              <span className="text-xl flex-shrink-0">{typeIcons[notif.type] || 'ℹ️'}</span>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-gray-900">{notif.title}</h4>
                <p className="text-sm text-gray-600 mt-0.5">{notif.message}</p>
                <p className="text-xs text-gray-400 mt-1">{formatRelativeTime(notif.createdAt)}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {notif.data?.lotId && (
                  <Link
                    to={`/lot/${notif.data.lotId}`}
                    className="p-1.5 hover:bg-gray-100 rounded text-gray-400 hover:text-primary-600"
                    title="Lihat Lot"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                )}
                {!notif.isRead && (
                  <button
                    onClick={() => markAsRead(notif.id)}
                    className="p-1.5 hover:bg-gray-100 rounded text-gray-400 hover:text-success-600"
                    title="Tandai dibaca"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}