import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Upload, Check, Image as ImageIcon, X } from 'lucide-react';

const STEPS = ['Info Dasar', 'Foto', 'Aturan Lelang'];

export default function CreateLotPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState([]);

  const [form, setForm] = useState({
    title: '', description: '', categoryId: '',
    startingPrice: '', reservePrice: '', buyNowPrice: '',
    startTime: '', endTime: '',
    antiSnipeWindow: '60', antiSnipeExtend: '120',
  });

  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {});
  }, []);

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleImageSelect(e) {
    const files = Array.from(e.target.files);
    if (images.length + files.length > 8) {
      toast.error('Maksimal 8 foto');
      return;
    }
    const newImages = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...newImages]);
  }

  function removeImage(idx) {
    setImages((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[idx].preview);
      updated.splice(idx, 1);
      return updated;
    });
  }

  function validateStep() {
    if (step === 0) {
      if (!form.title) { toast.error('Judul lot wajib diisi'); return false; }
      if (!form.categoryId) { toast.error('Pilih kategori'); return false; }
      if (!form.startingPrice || Number(form.startingPrice) <= 0) { toast.error('Harga dasar harus lebih dari 0'); return false; }
      if (!form.description) { toast.error('Deskripsi wajib diisi'); return false; }
    }
    if (step === 2) {
      if (!form.startTime) { toast.error('Waktu mulai wajib diisi'); return false; }
      if (!form.endTime) { toast.error('Waktu berakhir wajib diisi'); return false; }
      if (new Date(form.endTime) <= new Date(form.startTime)) { toast.error('Waktu berakhir harus setelah waktu mulai'); return false; }
    }
    return true;
  }

  function nextStep() {
    if (validateStep()) setStep((s) => Math.min(s + 1, 2));
  }

  async function handleSubmit() {
    if (!validateStep()) return;
    setLoading(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value) formData.append(key, value);
      });
      images.forEach((img) => formData.append('images', img.file));

      const lot = await api.createLot(formData);
      toast.success('Lot berhasil diajukan! Menunggu verifikasi admin sebelum tayang.', { duration: 5000 });
      navigate('/seller');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-gray-500 hover:text-gray-700 mb-4 text-sm">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>

      <h1 className="text-2xl font-bold text-gray-900 mb-6">Buat Lelang Baru</h1>

      {/* Step indicator */}
      <div className="flex items-center mb-8">
        {STEPS.map((s, i) => (
          <div key={i} className="flex items-center">
            <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
              i <= step ? 'bg-primary-600 text-white' : 'bg-gray-200 text-gray-500'
            }`}>
              {i < step ? <Check className="w-4 h-4" /> : i + 1}
            </div>
            <span className={`ml-2 text-sm font-medium ${i === step ? 'text-gray-900' : 'text-gray-400'}`}>{s}</span>
            {i < 2 && <div className={`flex-1 h-0.5 mx-4 ${i < step ? 'bg-primary-600' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>

      <div className="card p-6">
        {/* Step 1: Basic Info */}
        {step === 0 && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Judul Lot *</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => updateForm('title', e.target.value)}
                className="input-field"
                placeholder="Contoh: iPhone 15 Pro Max 256GB"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Kategori *</label>
              <select
                value={form.categoryId}
                onChange={(e) => updateForm('categoryId', e.target.value)}
                className="input-field"
              >
                <option value="">Pilih kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Deskripsi *</label>
              <textarea
                value={form.description}
                onChange={(e) => updateForm('description', e.target.value)}
                className="input-field"
                rows={5}
                placeholder="Deskripsikan barang secara detail..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Harga Dasar (Rp) *</label>
                <input
                  type="number"
                  value={form.startingPrice}
                  onChange={(e) => updateForm('startingPrice', e.target.value)}
                  className="input-field"
                  placeholder="1000000"
                  min="1"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Reserve Price (Rp) <span className="text-gray-400 text-xs">opsional</span></label>
                <input
                  type="number"
                  value={form.reservePrice}
                  onChange={(e) => updateForm('reservePrice', e.target.value)}
                  className="input-field"
                  placeholder="Harga minimum tersembunyi"
                  min="0"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Buy Now Price (Rp) <span className="text-gray-400 text-xs">opsional</span></label>
              <input
                type="number"
                value={form.buyNowPrice}
                onChange={(e) => updateForm('buyNowPrice', e.target.value)}
                className="input-field"
                placeholder="Harga beli langsung"
                min="0"
              />
            </div>
          </div>
        )}

        {/* Step 2: Photos */}
        {step === 1 && (
          <div className="animate-fade-in">
            <p className="text-sm text-gray-500 mb-4">Upload foto barang (maksimal 8 foto, format JPEG/PNG/WebP)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {images.map((img, idx) => (
                <div key={idx} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                  <img src={img.preview} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => removeImage(idx)}
                    className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white hover:bg-black/80"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {images.length < 8 && (
                <label className="aspect-square rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-primary-400 hover:bg-primary-50 transition-colors">
                  <Upload className="w-6 h-6 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-400">Upload</span>
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handleImageSelect} />
                </label>
              )}
            </div>
            <p className="text-xs text-gray-400">{images.length}/8 foto diupload</p>
          </div>
        )}

        {/* Step 3: Auction Rules */}
        {step === 2 && (
          <div className="space-y-4 animate-fade-in">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Waktu Mulai *</label>
                <input
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(e) => updateForm('startTime', e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Waktu Berakhir *</label>
                <input
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(e) => updateForm('endTime', e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Anti-Snipe Window (detik)</label>
                <input
                  type="number"
                  value={form.antiSnipeWindow}
                  onChange={(e) => updateForm('antiSnipeWindow', e.target.value)}
                  className="input-field"
                  min="30"
                  max="300"
                />
                <p className="text-xs text-gray-400 mt-1">Bid dalam jendela ini akan memperpanjang timer</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">Perpanjangan (detik)</label>
                <input
                  type="number"
                  value={form.antiSnipeExtend}
                  onChange={(e) => updateForm('antiSnipeExtend', e.target.value)}
                  className="input-field"
                  min="60"
                  max="600"
                />
                <p className="text-xs text-gray-400 mt-1">Durasi perpanjangan saat anti-snipe aktif</p>
              </div>
            </div>
            <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
              <h4 className="font-medium text-primary-700 text-sm mb-2">📌 Ringkasan</h4>
              <ul className="text-sm text-primary-600 space-y-1">
                <li>Judul: <strong>{form.title || '-'}</strong></li>
                <li>Harga Dasar: <strong>{form.startingPrice ? `Rp ${Number(form.startingPrice).toLocaleString('id-ID')}` : '-'}</strong></li>
                {form.reservePrice && <li>Reserve Price: <strong>Rp {Number(form.reservePrice).toLocaleString('id-ID')}</strong></li>}
                {form.buyNowPrice && <li>Buy Now: <strong>Rp {Number(form.buyNowPrice).toLocaleString('id-ID')}</strong></li>}
                <li>Foto: <strong>{images.length} foto</strong></li>
              </ul>
            </div>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
          {step > 0 ? (
            <button onClick={() => setStep((s) => s - 1)} className="btn-outline btn-sm flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Sebelumnya
            </button>
          ) : <div />}
          {step < 2 ? (
            <button onClick={nextStep} className="btn-primary btn-sm flex items-center gap-1">
              Selanjutnya <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={loading} className="btn-primary btn-sm flex items-center gap-1">
              {loading ? 'Memproses...' : <><Check className="w-4 h-4" /> Submit Lelang</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}