import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, Save } from 'lucide-react';

export default function EditLotPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [lot, setLot] = useState(null);
  const [form, setForm] = useState({
    title: '', description: '', categoryId: '',
    startingPrice: '', reservePrice: '', buyNowPrice: '',
    startTime: '', endTime: '',
  });

  useEffect(() => {
    Promise.all([
      api.getCategories(),
      api.getLot(id),
    ]).then(([cats, lotData]) => {
      setCategories(cats);
      setLot(lotData);
      setForm({
        title: lotData.title || '',
        description: lotData.description || '',
        categoryId: lotData.categoryId || '',
        startingPrice: lotData.startingPrice?.toString() || '',
        reservePrice: lotData.reservePrice?.toString() || '',
        buyNowPrice: lotData.buyNowPrice?.toString() || '',
        startTime: lotData.startTime ? new Date(lotData.startTime).toISOString().slice(0, 16) : '',
        endTime: lotData.endTime ? new Date(lotData.endTime).toISOString().slice(0, 16) : '',
      });
      setLoading(false);
    }).catch(() => {
      toast.error('Gagal memuat data lot');
      navigate('/seller');
    });
  }, [id]);

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title || !form.description) {
      toast.error('Judul dan deskripsi wajib diisi');
      return;
    }
    setSaving(true);
    try {
      await api.updateLot(id, form);
      toast.success('Lot berhasil diperbarui');
      navigate('/seller');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="text-center py-20"><div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full mx-auto" /></div>;
  }

  if (lot?.totalBids > 0) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 mb-4">Lot yang sudah memiliki bid tidak dapat diubah.</p>
        <button onClick={() => navigate('/seller')} className="btn-outline btn-sm">Kembali ke Dashboard</button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-gray-500 hover:text-gray-700 mb-4 text-sm">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>

      <h1 className="text-2xl font-bold text-gray-900 mb-6">Edit Lot Lelang</h1>

      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 block">Judul Lot *</label>
          <input type="text" value={form.title} onChange={(e) => updateForm('title', e.target.value)} className="input-field" />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 block">Kategori *</label>
          <select value={form.categoryId} onChange={(e) => updateForm('categoryId', e.target.value)} className="input-field">
            <option value="">Pilih kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 block">Deskripsi *</label>
          <textarea value={form.description} onChange={(e) => updateForm('description', e.target.value)} className="input-field" rows={5} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Harga Dasar (Rp)</label>
            <input type="number" value={form.startingPrice} onChange={(e) => updateForm('startingPrice', e.target.value)} className="input-field" min="1" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Reserve Price (Rp)</label>
            <input type="number" value={form.reservePrice} onChange={(e) => updateForm('reservePrice', e.target.value)} className="input-field" min="0" />
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-1 block">Buy Now Price (Rp)</label>
          <input type="number" value={form.buyNowPrice} onChange={(e) => updateForm('buyNowPrice', e.target.value)} className="input-field" min="0" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Waktu Mulai</label>
            <input type="datetime-local" value={form.startTime} onChange={(e) => updateForm('startTime', e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 block">Waktu Berakhir</label>
            <input type="datetime-local" value={form.endTime} onChange={(e) => updateForm('endTime', e.target.value)} className="input-field" />
          </div>
        </div>

        <div className="flex gap-3 pt-4 border-t border-gray-100">
          <button type="button" onClick={() => navigate('/seller')} className="flex-1 btn-outline btn-sm">Batal</button>
          <button type="submit" disabled={saving} className="flex-1 btn-primary btn-sm flex items-center justify-center gap-1">
            <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  );
}