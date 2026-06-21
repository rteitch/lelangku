import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import {
  BarChart3, TrendingUp, Package, Hammer, DollarSign,
  Eye, CheckCircle, XCircle, ArrowRight
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function SellerAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  async function fetchAnalytics() {
    try {
      const result = await api.getSellerAnalytics();
      setData(result);
    } catch (err) {
      toast.error('Gagal memuat analitik');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-gray-200 rounded w-1/4" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-gray-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { stats, recentBids, categoryStats, monthlyStats } = data;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 className="w-7 h-7 text-primary-600" /> Analitik Seller
          </h1>
          <p className="text-gray-500 text-sm mt-1">Performa lelang Anda secara keseluruhan</p>
        </div>
        <Link to="/seller" className="btn-outline btn-sm text-sm flex items-center gap-1">
          <Package className="w-4 h-4" /> Kelola Lot
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={Package} label="Total Lot" value={stats.totalLots} color="primary" />
        <StatCard icon={TrendingUp} label="Live" value={stats.liveLots} color="danger" />
        <StatCard icon={CheckCircle} label="Terjual" value={stats.soldLots} color="success" />
        <StatCard icon={XCircle} label="Tidak Terjual" value={stats.unsoldLots} color="warning" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <StatCard icon={Hammer} label="Total Bid Masuk" value={stats.totalBids} color="warning" />
        <StatCard icon={DollarSign} label="Total Revenue" value={formatCurrency(stats.totalRevenue)} color="success" />
        <StatCard icon={BarChart3} label="Rata-rata Bid/Lot" value={stats.avgBidsPerLot} color="primary" />
      </div>

      {/* Category Performance */}
      {categoryStats.length > 0 && (
        <div className="card p-6 mb-8">
          <h3 className="font-bold text-gray-900 mb-4">Performa per Kategori</h3>
          <div className="space-y-3">
            {categoryStats.map((cat) => {
              const maxBids = Math.max(...categoryStats.map((c) => c._sum.totalBids || 0), 1);
              const percentage = ((cat._sum.totalBids || 0) / maxBids) * 100;
              return (
                <div key={cat.categoryId} className="flex items-center gap-4">
                  <div className="w-32 text-sm font-medium text-gray-700 truncate">
                    {cat.category?.icon} {cat.category?.name || 'Unknown'}
                  </div>
                  <div className="flex-1 bg-gray-100 rounded-full h-6 overflow-hidden">
                    <div
                      className="bg-primary-500 h-full rounded-full flex items-center justify-end pr-2 transition-all duration-500"
                      style={{ width: `${Math.max(percentage, 5)}%` }}
                    >
                      <span className="text-xs text-white font-bold">{cat._sum.totalBids || 0} bid</span>
                    </div>
                  </div>
                  <div className="w-24 text-right text-sm font-bold text-gray-700">
                    {formatCurrency(cat._sum.currentPrice || 0)}
                  </div>
                  <div className="w-12 text-right text-xs text-gray-500">
                    {cat._count.id} lot
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Lot Performance Table */}
      {monthlyStats.length > 0 && (
        <div className="card overflow-hidden mb-8">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h3 className="font-semibold text-gray-700">Performa Lot (Selesai)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-2 font-medium text-gray-500">Lot</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-500">Status</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-500">Harga Akhir</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-500">Bid</th>
                  <th className="text-center px-4 py-2 font-medium text-gray-500">Dilihat</th>
                  <th className="text-right px-4 py-2 font-medium text-gray-500">Berakhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {monthlyStats.map((lot) => (
                  <tr key={lot.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2">
                      <Link to={`/lot/${lot.id}`} className="font-medium text-gray-900 hover:text-primary-600 line-clamp-1 text-sm">
                        {lot.title}
                      </Link>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        lot.status === 'SOLD' ? 'bg-success-100 text-success-700' :
                        lot.status === 'UNSOLD' ? 'bg-warning-100 text-warning-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {lot.status === 'SOLD' ? 'Terjual' : lot.status === 'UNSOLD' ? 'Tidak Laku' : lot.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right font-bold tabular-nums">{formatCurrency(lot.currentPrice)}</td>
                    <td className="px-4 py-2 text-center font-medium">{lot.totalBids}</td>
                    <td className="px-4 py-2 text-center text-gray-500">{lot.viewCount}</td>
                    <td className="px-4 py-2 text-right text-xs text-gray-400">{formatDate(lot.endTime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Bids */}
      {recentBids.length > 0 && (
        <div className="card p-6">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Hammer className="w-5 h-5 text-warning-500" /> Bid Terbaru
          </h3>
          <div className="space-y-2">
            {recentBids.slice(0, 10).map((bid) => (
              <div key={bid.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
                    {bid.user?.name?.charAt(0) || '?'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {bid.user?.name || 'Anonymous'} {bid.isAutoBid && <span className="text-xs text-gray-400">(Auto)</span>}
                    </p>
                    <p className="text-xs text-gray-400 truncate">{bid.lot?.title}</p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  <p className="font-bold text-sm tabular-nums">{formatCurrency(bid.amount)}</p>
                  <p className="text-xs text-gray-400">{formatDate(bid.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {monthlyStats.length === 0 && recentBids.length === 0 && (
        <div className="text-center py-12">
          <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 mb-4">Belum ada data analitik</p>
          <Link to="/seller/create-lot" className="btn-primary btn-sm">Buat Lelang Pertama</Link>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  const bgColors = {
    primary: 'bg-primary-50 text-primary-600',
    danger: 'bg-danger-50 text-danger-600',
    warning: 'bg-warning-50 text-warning-600',
    success: 'bg-success-50 text-success-600',
  };
  return (
    <div className="card p-4">
      <div className={`w-10 h-10 rounded-lg ${bgColors[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  );
}