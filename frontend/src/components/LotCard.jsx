import { Link } from 'react-router-dom';
import { Eye, Users, Hammer } from 'lucide-react';
import CountdownTimer from './CountdownTimer';
import { formatCurrency, getStatusBadge } from '../utils/format';

export default function LotCard({ lot }) {
  const statusBadge = getStatusBadge(lot.status);
  const imageUrl = lot.images?.[0] || null;

  return (
    <Link to={`/lot/${lot.id}`} className="card group block">
      {/* Image */}
      <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={lot.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100">
            <Hammer className="w-12 h-12 text-primary-300" />
          </div>
        )}
        {/* Status badge */}
        <div className="absolute top-3 left-3">
          <span className={statusBadge.class}>{statusBadge.text}</span>
        </div>
        {/* Category */}
        {lot.category && (
          <div className="absolute top-3 right-3">
            <span className="bg-black/50 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
              {lot.category.icon || ''} {lot.category.name}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        <h3 className="font-semibold text-gray-900 line-clamp-2 mb-2 group-hover:text-primary-600 transition-colors">
          {lot.title}
        </h3>

        {/* Price */}
        <div className="mb-3">
          <p className="text-xs text-gray-500 mb-0.5">Harga Saat Ini</p>
          <p className="price-tag text-xl">{formatCurrency(lot.currentPrice)}</p>
        </div>

        {/* Timer */}
        {lot.status === 'LIVE' && (
          <div className="mb-3">
            <CountdownTimer endTime={lot.endTime} compact />
          </div>
        )}
        {lot.status === 'SCHEDULED' && (
          <div className="text-sm text-primary-600 font-medium mb-3">
            Dimulai: {new Date(lot.startTime).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          </div>
        )}

        {/* Stats row */}
        <div className="flex items-center justify-between text-xs text-gray-500 pt-3 border-t border-gray-100">
          <div className="flex items-center gap-1">
            <Hammer className="w-3.5 h-3.5" />
            <span>{lot._count?.bids || lot.totalBids || 0} bid</span>
          </div>
          <div className="flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" />
            <span>{lot.viewCount || 0} dilihat</span>
          </div>
        </div>
      </div>
    </Link>
  );
}