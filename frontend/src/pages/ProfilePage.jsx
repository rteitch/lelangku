import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { User, Mail, Phone, Shield, Calendar, Save } from 'lucide-react';
import { formatDate } from '../utils/format';
import toast from 'react-hot-toast';

export default function ProfilePage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [changingPw, setChangingPw] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateProfile({ name, phone });
      toast.success('Profil berhasil diperbarui');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
        <User className="w-6 h-6" /> Profil Saya
      </h1>

      <div className="card p-6 mb-6">
        {/* Avatar */}
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
          <div className="w-16 h-16 bg-primary-100 text-primary-700 rounded-full flex items-center justify-center text-2xl font-bold">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{user?.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                user?.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                user?.role === 'SELLER' ? 'bg-blue-100 text-blue-700' :
                'bg-gray-100 text-gray-700'
              }`}>{user?.role}</span>
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Bergabung {formatDate(user?.createdAt)}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input type="email" value={user?.email} disabled className="input-field pl-10 bg-gray-50 text-gray-500" />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Nama</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field pl-10"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">No. Telepon</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field pl-10"
                placeholder="08123456789"
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-gray-900">Ubah Password</h3>
          <button onClick={() => setShowPasswordForm(!showPasswordForm)} className="text-sm text-primary-600 hover:underline">
            {showPasswordForm ? 'Tutup' : 'Ubah Password'}
          </button>
        </div>
        {showPasswordForm && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (passwordForm.newPassword !== passwordForm.confirmPassword) {
              toast.error('Konfirmasi password tidak cocok');
              return;
            }
            if (passwordForm.newPassword.length < 6) {
              toast.error('Password baru minimal 6 karakter');
              return;
            }
            setChangingPw(true);
            try {
              await api.changePassword({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
              toast.success('Password berhasil diubah');
              setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
              setShowPasswordForm(false);
            } catch (err) {
              toast.error(err.message);
            } finally {
              setChangingPw(false);
            }
          }} className="space-y-3 animate-fade-in">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Password Lama</label>
              <input type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Password Baru</label>
              <input type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="input-field" placeholder="Minimal 6 karakter" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Konfirmasi Password Baru</label>
              <input type="password" value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })} className="input-field" />
            </div>
            <button type="submit" disabled={changingPw} className="btn-primary btn-sm flex items-center gap-2">
              <Save className="w-4 h-4" /> {changingPw ? 'Menyimpan...' : 'Ubah Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}