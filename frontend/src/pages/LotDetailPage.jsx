import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import socketService from '../services/socket';
import api from '../services/api';
import CountdownTimer from '../components/CountdownTimer';
import Captcha from '../components/Captcha';
import { formatCurrency, formatRelativeTime, getStatusBadge } from '../utils/format';
import toast from 'react-hot-toast';
import {
  Hammer, Eye, Users, Heart, Share2, ArrowLeft,
  ChevronUp, AlertTriangle, Check, X, Shield, Clock, Zap
} from 'lucide-react';

export default function LotDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [lot, setLot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bidAmount, setBidAmount] = useState('');
  const [bidding, setBidding] = useState(false);
  const [showProxyModal, setShowProxyModal] = useState(false);
  const [proxyAmount, setProxyAmount] = useState('');
  const [activeViewers, setActiveViewers] = useState(0);
  const [serverEndTime, setServerEndTime] = useState(null);
  const [antiSnipeMessage, setAntiSnipeMessage] = useState(null);
  const [isWatched, setIsWatched] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  const bidInputRef = useRef(null);

  // Fetch lot data
  useEffect(() => {
    fetchLot();
  }, [id]);

  // Socket setup
  useEffect(() => {
    if (!lot) return;

    socketService.joinLot(lot.id);

    const handleNewBid = (data) => {
      if (data.lotId === lot.id) {
        setLot((prev) => {
          if (!prev) return prev;
          const newBid = {
            id: data.bidId,
            amount: data.amount,
            timestamp: data.timestamp,
            isAutoBid: data.isAutoBid,
            isWinning: true,
            user: { id: data.bidderId, name: data.bidderName },
          };
          const updatedBids = [newBid, ...prev.bids.map((b) => ({ ...b, isWinning: false }))].slice(0, 50);
          return {
            ...prev,
            currentPrice: data.amount,
            totalBids: (prev.totalBids || 0) + 1,
            minimumBid: data.amount + prev.bidIncrement,
            bids: updatedBids,
          };
        });

        if (data.bidderId === user?.id) {
          toast.success('Bid berhasil terpasang!', { icon: '🎉' });
        }
      }
    };

    const handleBidConfirmed = (data) => {
      setBidding(false);
      setBidAmount('');
    };

    const handleBidError = (data) => {
      setBidding(false);
      toast.error(data.error);
    };

    const handleViewers = (data) => {
      setActiveViewers(data.count);
    };

    const handleExtended = (data) => {
      if (data.lotId === lot.id) {
        setAntiSnipeMessage(data.message);
        setServerEndTime(data.newEndTime);
        setLot((prev) => prev ? { ...prev, endTime: data.newEndTime } : prev);
        setTimeout(() => setAntiSnipeMessage(null), 5000);
        toast('⏰ Lelang diperpanjang! Anti-snipe aktif.', { duration: 4000 });
      }
    };

    const handleTimeSync = (data) => {
      if (data.lotId === lot.id) {
        setServerEndTime(data.endTime);
      }
    };

    socketService.on('bid:new', handleNewBid);
    socketService.on('bid:confirmed', handleBidConfirmed);
    socketService.on('bid:error', handleBidError);
    socketService.on('lot:viewers', handleViewers);
    socketService.on('lot:extended', handleExtended);
    socketService.on('lot:time', handleTimeSync);

    // Request time sync
    socketService.requestTime(lot.id);

    return () => {
      socketService.leaveLot(lot.id);
      socketService.off('bid:new', handleNewBid);
      socketService.off('bid:confirmed', handleBidConfirmed);
      socketService.off('bid:error', handleBidError);
      socketService.off('lot:viewers', handleViewers);
      socketService.off('lot:extended', handleExtended);
      socketService.off('lot:time', handleTimeSync);
    };
  }, [lot?.id, user?.id]);

  async function fetchLot() {
    try {
      const data = await api.getLot(id);
      setLot(data);
      setBidAmount(data.minimumBid?.toString() || '');
      setServerEndTime(data.endTime);
    } catch (err) {
      toast.error('Gagal memuat data lot');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }

  function handlePlaceBid() {
    if (!isAuthenticated) {
      toast.error('Silakan login untuk menawar');
      navigate('/login');
      return;
    }
    if (!captchaVerified) {
      toast.error('Silakan verifikasi captcha terlebih dahulu');
      return;
    }
    const amount = Number(bidAmount);
    if (isNaN(amount) || amount < lot.minimumBid) {
      toast.error(`Bid minimum adalah ${formatCurrency(lot.minimumBid)}`);
      return;
    }
    setBidding(true);
    socketService.placeBid(lot.id, amount);
  }

  function handleQuickBid(step = 1) {
    const newAmount = Number(lot.currentPrice) + lot.bidIncrement * step;
    setBidAmount(newAmount.toString());
  }

  function handleSetProxy() {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const amount = Number(proxyAmount);
    if (isNaN(amount) || amount < lot.minimumBid) {
      toast.error(`Bid maksimum harus minimal ${formatCurrency(lot.minimumBid)}`);
      return;
    }
    socketService.setProxyBid(lot.id, amount);
    setShowProxyModal(false);
    setProxyAmount('');
    toast.success('Auto-Bid berhasil diatur!');
  }

  async function handleBuyNow() {
    if (!isAuthenticated) {
      toast.error('Silakan login untuk membeli');
      navigate('/login');
      return;
    }
    if (!captchaVerified) {
      toast.error('Silakan verifikasi captcha terlebih dahulu');
      return;
    }
    if (!confirm(`Beli langsung dengan harga ${formatCurrency(lot.buyNowPrice)}? (Termasuk biaya admin 5%)`)) return;
    setBuyingNow(true);
    try {
      const result = await api.buyNow(lot.id);
      toast.success(result.message);
      fetchLot();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBuyingNow(false);
    }
  }

  async function toggleWatchlist() {
    if (!isAuthenticated) { navigate('/login'); return; }
    try {
      const result = await api.toggleWatchlist(lot.id);
      setIsWatched(result.watched);
      toast.success(result.message);
    } catch (err) {
      toast.error('Gagal mengubah watchlist');
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-gray-200 rounded w-1/3" />
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-3 space-y-4">
            <div className="aspect-video bg-gray-200 rounded-xl" />
          </div>
          <div className="lg:col-span-2 space-y-4">
            <div className="h-64 bg-gray-200 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!lot) return null;

  const isLeading = lot.userStatus?.status === 'LEADING';
  const statusBadge = getStatusBadge(lot.status);
  const isEnded = ['SOLD', 'UNSOLD', 'ENDED', 'CANCELLED'].includes(lot.status);
  const isOwner = user?.id === lot.sellerId;

  return (
    <div className="animate-fade-in">
      {/* Back button */}
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-gray-500 hover:text-gray-700 mb-4 text-sm">
        <ArrowLeft className="w-4 h-4" /> Kembali
      </button>

      {/* Anti-snipe toast */}
      {antiSnipeMessage && (
        <div className="fixed top-20 right-4 z-50 bg-warning-500 text-white px-6 py-3 rounded-lg shadow-lg animate-slide-up flex items-center gap-2">
          <Zap className="w-5 h-5" />
          {antiSnipeMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left column - Images & Info */}
        <div className="lg:col-span-3 space-y-6">
          {/* Image gallery */}
          <div className="bg-gray-100 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
            {lot.images?.[0] ? (
              <img src={lot.images[0]} alt={lot.title} className="w-full h-full object-contain" />
            ) : (
              <div className="text-center p-8">
                <Hammer className="w-16 h-16 text-primary-300 mx-auto mb-4" />
                <p className="text-gray-400">Foto belum tersedia</p>
              </div>
            )}
          </div>

          {/* Lot info */}
          <div className="card p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className={statusBadge.class}>{statusBadge.text}</span>
                  {lot.category && (
                    <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full">
                      {lot.category.name}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-gray-900">{lot.title}</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Dijual oleh <span className="font-medium text-gray-700">{lot.seller?.name}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={toggleWatchlist} className={`p-2 rounded-lg border transition-colors ${isWatched ? 'bg-danger-50 border-danger-200 text-danger-500' : 'border-gray-200 text-gray-400 hover:text-danger-500'}`}>
                  <Heart className={`w-5 h-5 ${isWatched ? 'fill-current' : ''}`} />
                </button>
                <button className="p-2 rounded-lg border border-gray-200 text-gray-400 hover:text-primary-500 transition-colors">
                  <Share2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="prose prose-sm max-w-none text-gray-600">
              <p className="whitespace-pre-wrap">{lot.description}</p>
            </div>

            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-100 text-sm text-gray-500">
              <div className="flex items-center gap-1"><Eye className="w-4 h-4" /> {lot.viewCount} dilihat</div>
              <div className="flex items-center gap-1"><Hammer className="w-4 h-4" /> {lot.totalBids} bid</div>
              <div className="flex items-center gap-1"><Users className="w-4 h-4" /> {activeViewers} menonton</div>
            </div>
          </div>

          {/* Bid history */}
          <div className="card p-6">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary-500" />
              Riwayat Bid Live
            </h3>
            {lot.bids?.length > 0 ? (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {lot.bids.map((bid, idx) => (
                  <div
                    key={bid.id}
                    className={`flex items-center justify-between py-2.5 px-3 rounded-lg ${
                      bid.isWinning ? 'bg-success-50 border border-success-200' :
                      idx % 2 === 0 ? 'bg-gray-50' : ''
                    } animate-fade-in`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        bid.isWinning ? 'bg-success-500 text-white' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {bid.isWinning ? <Check className="w-4 h-4" /> : idx + 1}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {bid.user?.name || 'Anonymous'}
                          {bid.user?.id === user?.id && <span className="ml-1 text-xs text-primary-600">(Anda)</span>}
                          {bid.isAutoBid && <span className="ml-1 text-xs text-gray-400">(Auto)</span>}
                        </p>
                        <p className="text-xs text-gray-400">{formatRelativeTime(bid.timestamp)}</p>
                      </div>
                    </div>
                    <span className={`font-bold tabular-nums ${bid.isWinning ? 'text-success-700 text-lg' : 'text-gray-700'}`}>
                      {formatCurrency(bid.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-8">Belum ada bid. Jadilah yang pertama!</p>
            )}
          </div>
        </div>

        {/* Right column - Bidding Panel (Sticky) */}
        <div className="lg:col-span-2">
          <div className="lg:sticky lg:top-24 space-y-4">
            {/* Main bidding card */}
            <div className="card p-6">
              {/* Timer */}
              {lot.status === 'LIVE' && (
                <div className="mb-6">
                  <CountdownTimer endTime={lot.endTime} serverEndTime={serverEndTime} />
                </div>
              )}

              {/* Current price */}
              <div className="mb-6">
                <p className="text-sm text-gray-500 mb-1">Harga Tertinggi Saat Ini</p>
                <p className="text-3xl font-bold text-gray-900 tabular-nums">{formatCurrency(lot.currentPrice)}</p>
                {lot.bids?.[0] && (
                  <p className="text-sm text-gray-500 mt-1">
                    oleh <span className="font-medium">{lot.bids[0].user?.name}</span>
                  </p>
                )}
              </div>

              {/* User status indicator */}
              {isAuthenticated && lot.userStatus && !isEnded && (
                <div className={`flex items-center gap-2 p-3 rounded-lg mb-4 ${
                  isLeading ? 'bg-success-50 text-success-700' : 'bg-warning-50 text-warning-700'
                }`}>
                  {isLeading ? (
                    <><Check className="w-5 h-5" /> <span className="font-semibold">Anda Memimpin! 🎉</span></>
                  ) : (
                    <><AlertTriangle className="w-5 h-5" /> <span className="font-semibold">Anda Tersaingi — bid lagi!</span></>
                  )}
                </div>
              )}

              {/* Buy Now button */}
              {lot.buyNowPrice && lot.status === 'LIVE' && !isOwner && (
                <button
                  onClick={handleBuyNow}
                  disabled={buyingNow || !captchaVerified}
                  className="w-full btn-success mb-3 flex items-center justify-center gap-2"
                >
                  <Zap className="w-5 h-5" /> {buyingNow ? 'Memproses...' : `Beli Langsung — ${formatCurrency(lot.buyNowPrice)}`}
                </button>
              )}

              {/* Captcha verification */}
              {lot.status === 'LIVE' && !isOwner && isAuthenticated && (
                <div className="mb-3">
                  <Captcha onVerify={setCaptchaVerified} resetKey={lot.id} />
                </div>
              )}

              {/* Bidding form */}
              {lot.status === 'LIVE' && !isOwner && (
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-1 block">Nominal Bid Anda</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium">Rp</span>
                      <input
                        ref={bidInputRef}
                        type="number"
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        min={lot.minimumBid}
                        step={lot.bidIncrement}
                        className="input-field pl-10 text-lg font-bold tabular-nums"
                        placeholder={lot.minimumBid?.toLocaleString('id-ID')}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      Min: {formatCurrency(lot.minimumBid)} (increment: {formatCurrency(lot.bidIncrement)})
                    </p>
                  </div>

                  {/* Quick bid buttons */}
                  <div className="flex gap-2">
                    <button onClick={() => handleQuickBid(1)} className="flex-1 btn-outline btn-sm text-sm">
                      +1 Step ({formatCurrency(lot.bidIncrement)})
                    </button>
                    <button onClick={() => handleQuickBid(2)} className="flex-1 btn-outline btn-sm text-sm">
                      +2 Step ({formatCurrency(lot.bidIncrement * 2)})
                    </button>
                  </div>

                  {/* Bid button */}
                  <button
                    onClick={handlePlaceBid}
                    disabled={bidding || !isAuthenticated}
                    className="w-full btn-primary text-lg py-4 flex items-center justify-center gap-2"
                  >
                    {bidding ? (
                      <><span className="animate-spin">⏳</span> Memproses...</>
                    ) : (
                      <><Hammer className="w-5 h-5" /> Pasang Bid</>
                    )}
                  </button>

                  {!isAuthenticated && (
                    <p className="text-center text-sm text-gray-500">
                      <Link to="/login" className="text-primary-600 font-medium hover:underline">Masuk</Link> untuk mulai menawar
                    </p>
                  )}

                  {/* Proxy bid link */}
                  {isAuthenticated && (
                    <button
                      onClick={() => setShowProxyModal(true)}
                      className="w-full text-center text-sm text-primary-600 hover:underline py-1"
                    >
                      ⚡ Atur Auto-Bid (Proxy)
                    </button>
                  )}
                </div>
              )}

              {/* Ended state */}
              {isEnded && (
                <div className="text-center py-4">
                  {lot.status === 'SOLD' && (
                    <>
                      <p className="text-lg font-bold text-success-600 mb-1">Terjual!</p>
                      <p className="text-gray-500">Harga akhir: {formatCurrency(lot.currentPrice)}</p>
                    </>
                  )}
                  {lot.status === 'UNSOLD' && (
                    <>
                      <p className="text-lg font-bold text-gray-500 mb-1">Tidak Terjual</p>
                      <p className="text-gray-400 text-sm">Reserve price tidak tercapai</p>
                    </>
                  )}
                </div>
              )}

              {/* SCHEDULED state */}
              {lot.status === 'SCHEDULED' && (
                <div className="text-center py-4">
                  <p className="text-sm text-gray-500 mb-2">Lelang akan dimulai pada</p>
                  <p className="font-bold text-primary-600">
                    {new Date(lot.startTime).toLocaleDateString('id-ID', {
                      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                </div>
              )}
            </div>

            {/* Auction info card */}
            <div className="card p-4">
              <h4 className="font-semibold text-gray-700 mb-3 text-sm">Info Lelang</h4>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-gray-500">Harga Awal</dt>
                  <dd className="font-medium">{formatCurrency(lot.startingPrice)}</dd>
                </div>
                {lot.reservePrice && (
                  <div className="flex justify-between">
                    <dt className="text-gray-500">Reserve Price</dt>
                    <dd className="font-medium text-warning-600">
                      {lot.userStatus ? (Number(lot.currentPrice) >= Number(lot.reservePrice) ? '✅ Tercapai' : '❌ Belum') : '🔒 Tersembunyi'}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-gray-500">Increment</dt>
                  <dd className="font-medium">{formatCurrency(lot.bidIncrement)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-500">Anti-Snipe</dt>
                  <dd className="font-medium">{lot.antiSnipeWindow}s window / +{lot.antiSnipeExtend}s extend</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Proxy Bid Modal */}
      {showProxyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setShowProxyModal(false)} />
          <div className="relative bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">⚡ Atur Auto-Bid</h3>
              <button onClick={() => setShowProxyModal(false)} className="p-1 hover:bg-gray-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Sistem akan otomatis menaikkan bid Anda dengan kenaikan minimum setiap kali ada yang menyaingi, hingga mencapai batas maksimum yang Anda tentukan.
            </p>
            <div className="mb-4">
              <label className="text-sm font-medium text-gray-700 mb-1 block">Bid Maksimum</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">Rp</span>
                <input
                  type="number"
                  value={proxyAmount}
                  onChange={(e) => setProxyAmount(e.target.value)}
                  min={lot.minimumBid}
                  className="input-field pl-10 text-lg font-bold"
                  placeholder={lot.minimumBid?.toLocaleString('id-ID')}
                />
              </div>
              <p className="text-xs text-gray-400 mt-1">Minimum: {formatCurrency(lot.minimumBid)}</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowProxyModal(false)} className="flex-1 btn-outline btn-sm">Batal</button>
              <button onClick={handleSetProxy} className="flex-1 btn-primary btn-sm">Atur Auto-Bid</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}