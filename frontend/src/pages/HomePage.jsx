import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, SlidersHorizontal, X } from 'lucide-react';
import api from '../services/api';
import LotCard from '../components/LotCard';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [lots, setLots] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'endTime');
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.getCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    fetchLots();
  }, [category, status, sort, page]);

  async function fetchLots() {
    setLoading(true);
    try {
      const params = { page, limit: 20, sort, order: 'asc' };
      if (search) params.search = search;
      if (category) params.category = category;
      if (status) params.status = status;

      const data = await api.getLots(params);
      setLots(data.lots);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Error fetching lots:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    setPage(1);
    fetchLots();
  }

  function clearFilters() {
    setSearch('');
    setCategory('');
    setStatus('');
    setSort('endTime');
    setPage(1);
  }

  const liveLots = lots.filter((l) => l.status === 'LIVE');
  const scheduledLots = lots.filter((l) => l.status === 'SCHEDULED');

  return (
    <div>
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-800 rounded-2xl p-8 md:p-12 mb-8 text-white">
        <h1 className="text-3xl md:text-4xl font-bold mb-3">
          Lelang Online <span className="text-primary-200">Real-Time</span>
        </h1>
        <p className="text-primary-100 text-lg mb-6 max-w-xl">
          Temukan barang unik & langka. Tawar secara langsung, menangkan dengan harga terbaik.
        </p>
        <form onSubmit={handleSearch} className="flex gap-2 max-w-xl">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Cari barang lelang..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-lg text-gray-900 focus:ring-2 focus:ring-primary-300"
            />
          </div>
          <button type="submit" className="bg-white text-primary-700 px-6 py-3 rounded-lg font-semibold hover:bg-primary-50 transition-colors">
            Cari
          </button>
        </form>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-1.5 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filter
        </button>

        {/* Quick category chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => { setCategory(''); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              !category ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            Semua
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => { setCategory(cat.slug); setPage(1); }}
              className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                category === cat.slug ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>

        {/* Sort */}
        <select
          value={sort}
          onChange={(e) => { setSort(e.target.value); setPage(1); }}
          className="ml-auto px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
        >
          <option value="endTime">Berakhir Terdekat</option>
          <option value="newest">Terbaru</option>
          <option value="price">Harga Terendah</option>
          <option value="bids">Paling Banyak Bid</option>
        </select>

        {(category || status || search) && (
          <button onClick={clearFilters} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
            <X className="w-4 h-4" /> Reset
          </button>
        )}
      </div>

      {/* Extended filters panel */}
      {showFilters && (
        <div className="card p-4 mb-6 animate-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Status</label>
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                className="input-field text-sm"
              >
                <option value="">Semua Status</option>
                <option value="LIVE">Sedang Berlangsung</option>
                <option value="SCHEDULED">Segera Dimulai</option>
                <option value="SOLD">Sudah Terjual</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Results info */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-gray-500">
          Menampilkan {lots.length} dari {pagination.total} lot lelang
        </p>
      </div>

      {/* Lot grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card animate-pulse">
              <div className="aspect-[4/3] bg-gray-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-4 bg-gray-200 rounded w-1/2" />
                <div className="h-6 bg-gray-200 rounded w-2/3" />
              </div>
            </div>
          ))}
        </div>
      ) : lots.length === 0 ? (
        <div className="text-center py-20">
          <Filter className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">Tidak Ada Lelang Ditemukan</h3>
          <p className="text-gray-500">Coba ubah filter atau kata kunci pencarian Anda.</p>
        </div>
      ) : (
        <>
          {/* Live section */}
          {liveLots.length > 0 && (
            <div className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-danger-500 rounded-full animate-pulse" />
                Sedang Berlangsung
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {liveLots.map((lot) => (
                  <LotCard key={lot.id} lot={lot} />
                ))}
              </div>
            </div>
          )}

          {/* Scheduled section */}
          {scheduledLots.length > 0 && (
            <div className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Segera Dimulai</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {scheduledLots.map((lot) => (
                  <LotCard key={lot.id} lot={lot} />
                ))}
              </div>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              {Array.from({ length: pagination.totalPages }).map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i + 1)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    page === i + 1 ? 'bg-primary-600 text-white' : 'bg-white border border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}