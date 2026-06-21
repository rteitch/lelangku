import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import {
  Users, Package, Hammer, DollarSign, TrendingUp,
  Shield, Eye, UserCheck, UserX, Search, AlertTriangle,
  Download, CheckCircle, XCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
    if (activeTab === 'lots') fetchLots();
  }, [activeTab]);

  async function fetchStats() {
    try {
      const data = await api.getAdminStats();
      setStats(data);
    } catch (err) {
      toast.error('Gagal memuat statistik');
    } finally {
      setLoading(false);
    }
  }

  async function fetchUsers() {
    try {
      const data = await api.getAdminUsers({ search: userSearch });
      setUsers(data.users);
    } catch (err) {
      toast.error('Gagal memuat users');
    }
  }

  async function fetchLots() {
    try {
      const data = await api.getAdminLots();
      setLots(data.lots);
    } catch (err) {
      toast.error('Gagal memuat lots');
    }
  }

  async function checkShill(lotId, lotTitle) {
    try {
      const result = await api.getShillCheck(lotId);
      if (result.hasAlerts) {
        const alertMessages = result.alerts.map(a => `[${a.severity}] ${a.message}`).join('\n');
        toast.error(`Peringatan Shill Bidding pada "${lotTitle}":\n${alertMessages}`, { duration: 8000 });
      } else {
        toast.success(`Tidak ada pola mencurigakan pada "${lotTitle}"`);
      }
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function moderateLot(lotId, approved, lotTitle) {
    const reason = !approved ? prompt('Alasan penolakan:') : null;
    if (!approved && !reason) return;
    try {
      await api.moderateLot(lotId, { approved, reason });
      toast.success(approved ? `"${lotTitle}" disetujui` : `"${lotTitle}" ditolak`);
      fetchLots();
    } catch (err) {
      toast.error(err.message);
    }
  }

  function downloadAuditLog() {
    window.open(api.getAuditLogCsvUrl(), '_blank');
  }

  async function toggleUser(userId) {
    try {
      await api.toggleUser(userId);
      toast.success('Status user berhasil diubah');
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const tabs = [
    { id: 'overview', label: 'Ringkasan', icon: TrendingUp },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'lots', label: 'Moderasi Lot', icon: Package },
  ];

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <Shield className="w-7 h-7 text-primary-600" />
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-gray-500 text-sm">Kelola platform LelangKu</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg mb-6 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {activeTab === 'overview' && stats && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card icon={Users} label="Total Users" value={stats.stats.totalUsers} color="primary" />
            <Card icon={Package} label="Total Lot" value={stats.stats.totalLots} color="blue" />
            <Card icon={TrendingUp} label="Lelang Live" value={stats.stats.activeLots} color="danger" />
            <Card icon={Hammer} label="Total Bid" value={stats.stats.totalBids} color="warning" />
            <Card icon={DollarSign} label="Revenue" value={formatCurrency(stats.stats.totalRevenue)} color="success" />
          </div>

          {/* Quick Actions */}
          <div className="flex gap-3">
            <button onClick={downloadAuditLog} className="btn-outline btn-sm flex items-center gap-1 text-sm">
              <Download className="w-4 h-4" /> Export Audit Log (CSV)
            </button>
          </div>

          {/* Recent lots */}
          <div className="card overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
              <h3 className="font-semibold text-gray-700">Lot Terbaru</h3>
            </div>
            <div className="divide-y divide-gray-100">
              {stats.recentLots.map((lot) => (
                <div key={lot.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 text-sm">{lot.title}</p>
                    <p className="text-xs text-gray-400">{lot.category?.name} · {lot.seller?.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm">{formatCurrency(lot.currentPrice)}</p>
                    <p className="text-xs text-gray-400">{lot._count?.bids || 0} bid</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Users tab */}
      {activeTab === 'users' && (
        <div className="animate-fade-in">
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                placeholder="Cari user..."
                className="input-field pl-9 py-2 text-sm"
              />
            </div>
            <button onClick={fetchUsers} className="btn-primary btn-sm text-sm">Cari</button>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">User</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Role</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Bid</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Lots</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Terdaftar</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{u.name}</p>
                      <p className="text-xs text-gray-400">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        u.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                        u.role === 'SELLER' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-100 text-gray-700'
                      }`}>{u.role}</span>
                    </td>
                    <td className="px-4 py-3 text-center">{u._count?.bids || 0}</td>
                    <td className="px-4 py-3 text-center">{u._count?.lots || 0}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleUser(u.id)}
                        className={`p-1.5 rounded ${u.isActive ? 'hover:bg-danger-50' : 'hover:bg-success-50'}`}
                        title={u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      >
                        {u.isActive ? <UserX className="w-4 h-4 text-danger-500" /> : <UserCheck className="w-4 h-4 text-success-500" />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lots tab */}
      {activeTab === 'lots' && (
        <div className="animate-fade-in">
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Lot</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Seller</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Harga</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-500">Bid</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lots.map((lot) => (
                  <tr key={lot.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 line-clamp-1">{lot.title}</p>
                      <p className="text-xs text-gray-400">{lot.category?.name}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{lot.seller?.name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        lot.status === 'LIVE' ? 'bg-danger-100 text-danger-700' :
                        lot.status === 'SOLD' ? 'bg-success-100 text-success-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>{lot.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatCurrency(lot.currentPrice)}</td>
                    <td className="px-4 py-3 text-center">{lot._count?.bids || 0}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/lot/${lot.id}`} className="p-1.5 hover:bg-gray-100 rounded" title="Lihat">
                          <Eye className="w-4 h-4 text-gray-400" />
                        </Link>
                        <button onClick={() => checkShill(lot.id, lot.title)} className="p-1.5 hover:bg-warning-50 rounded" title="Scan Shill Bidding">
                          <AlertTriangle className="w-4 h-4 text-warning-500" />
                        </button>
                        {(lot.status === 'SCHEDULED' || lot.status === 'DRAFT') && (
                          <>
                            <button onClick={() => moderateLot(lot.id, true, lot.title)} className="p-1.5 hover:bg-success-50 rounded" title="Setujui">
                              <CheckCircle className="w-4 h-4 text-success-500" />
                            </button>
                            <button onClick={() => moderateLot(lot.id, false, lot.title)} className="p-1.5 hover:bg-danger-50 rounded" title="Tolak">
                              <XCircle className="w-4 h-4 text-danger-500" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ icon: Icon, label, value, color }) {
  const bgColors = {
    primary: 'bg-primary-50 text-primary-600',
    blue: 'bg-blue-50 text-blue-600',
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