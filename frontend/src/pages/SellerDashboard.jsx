import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { formatCurrency, getStatusBadge, formatDate } from '../utils/format';
import CountdownTimer from '../components/CountdownTimer';
import {
  Plus, LayoutDashboard, Package, TrendingUp, DollarSign,
  Eye, Hammer, Edit, Trash2, ChevronRight, BarChart3
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function SellerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    fetchLots();
  }, [filter]);

  async function fetchLots() {
    setLoading(true);
    try {
      const params = {};
      if (filter) params.status = filter;
      const data = await api.getSellerLots(params);
      setLots(data.lots);
    } catch (err) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }

  async function deleteLot(lotId) {
    if (!confirm('Yakin ingin menghapus lot ini?')) return;
    try {
      await api.deleteLot(lotId);
      toast.success('Lot berhasil dihapus');
      fetchLots();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const stats = {
    total: lots.length,
    live: lots.filter((l) => l.status === 'LIVE').length,
    totalBids: lots.reduce((sum, l) => sum + (l._count?.bids || 0), 0),
    totalViews: lots.reduce((sum, l) => sum + (l.viewCount || 0), 0),
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard Seller</h1>
          <p className="text-gray-500 mt-1">Kelola lelang Anda, {user?.name}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/seller/analytics" className="btn-outline btn-sm flex items-center gap-1 text-sm">
            <BarChart3 className="w-4 h-4" /> Analitik
          </Link>
          <Link to="/seller/create-lot" className="btn-primary flex items-center gap-2">
            <Plus className="w-5 h-5" /> Buat Lelang Baru
          </Link>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={Package} label="Total Lot" value={stats.total} color="primary" />
        <StatCard icon={TrendingUp} label="Live" value={stats.live} color="danger" />
        <StatCard icon={Hammer} label="Total Bid" value={stats.totalBids} color="warning" />
        <StatCard icon={Eye} label="Total Views" value={stats.totalViews} color="success" />
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {['', 'DRAFT', 'LIVE', 'SCHEDULED', 'SOLD', 'UNSOLD'].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              filter === s ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {s || 'Semua'}
          </button>
        ))}
      </div>

      {/* Lots table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-400">Memuat...</div>
        ) : lots.length === 0 ? (
          <div className="p-8 text-center">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">Anda belum memiliki lot lelang.</p>
            <Link to="/seller/create-lot" className="btn-primary btn-sm">Buat Lelang Pertama</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Lot</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Harga Saat Ini</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Bid</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Timer</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lots.map((lot) => {
                  const badge = getStatusBadge(lot.status);
                  return (
                    <tr key={lot.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <Link to={`/lot/${lot.id}`} className="font-medium text-gray-900 hover:text-primary-600 line-clamp-1">
                          {lot.title}
                        </Link>
                        <p className="text-xs text-gray-400">{lot.category?.name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={badge.class}>{badge.text}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {formatCurrency(lot.currentPrice)}
                      </td>
                      <td className="px-4 py-3 text-center font-medium">
                        {lot._count?.bids || 0}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {lot.status === 'LIVE' ? (
                          <CountdownTimer endTime={lot.endTime} compact />
                        ) : lot.status === 'SCHEDULED' ? (
                          <span className="text-xs text-gray-400">
                            {formatDate(lot.startTime)}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/lot/${lot.id}`} className="p-1.5 hover:bg-gray-100 rounded" title="Lihat">
                            <Eye className="w-4 h-4 text-gray-400" />
                          </Link>
                          {lot.totalBids === 0 && (
                            <>
                              <Link to={`/seller/edit-lot/${lot.id}`} className="p-1.5 hover:bg-gray-100 rounded" title="Edit">
                                <Edit className="w-4 h-4 text-gray-400" />
                              </Link>
                              <button onClick={() => deleteLot(lot.id)} className="p-1.5 hover:bg-danger-50 rounded" title="Hapus">
                                <Trash2 className="w-4 h-4 text-gray-400 hover:text-danger-500" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  const colors = {
    primary: 'bg-primary-50 text-primary-600',
    danger: 'bg-danger-50 text-danger-600',
    warning: 'bg-warning-50 text-warning-600',
    success: 'bg-success-50 text-success-600',
  };
  return (
    <div className="card p-4">
      <div className={`w-10 h-10 rounded-lg ${colors[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500">{label}</p>
    </div>
  );
}