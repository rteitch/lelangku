export function formatCurrency(amount) {
  const num = Number(amount);
  if (isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(num) {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export function formatRelativeTime(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = now - date;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'Baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  if (hours < 24) return `${hours} jam lalu`;
  if (days < 7) return `${days} hari lalu`;
  return formatDate(dateStr);
}

export function getTimeRemaining(endTime) {
  const now = new Date();
  const end = new Date(endTime);
  const diff = end - now;

  if (diff <= 0) return { expired: true, text: 'Berakhir', days: 0, hours: 0, minutes: 0, seconds: 0 };

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  let text = '';
  if (days > 0) text = `${days}h ${hours}j ${minutes}m`;
  else if (hours > 0) text = `${hours}j ${minutes}m ${seconds}s`;
  else text = `${minutes}m ${seconds}s`;

  return { expired: false, text, days, hours, minutes, seconds, total: diff };
}

export function getUrgencyClass(totalMs) {
  if (totalMs <= 60000) return 'text-danger-500 animate-pulse-fast font-bold';
  if (totalMs <= 300000) return 'text-warning-500 font-bold';
  if (totalMs <= 3600000) return 'text-warning-600';
  return 'text-gray-600';
}

export function getStatusBadge(status) {
  switch (status) {
    case 'LIVE': return { class: 'badge-live', text: '🔴 LIVE' };
    case 'SCHEDULED': return { class: 'badge-scheduled', text: 'Segera' };
    case 'DRAFT': return { class: 'badge-ending', text: '⏳ Menunggu Verifikasi' };
    case 'ENDED': case 'SOLD': return { class: 'badge-ended', text: 'Selesai' };
    case 'UNSOLD': return { class: 'badge-ended', text: 'Tidak Terjual' };
    case 'CANCELLED': return { class: 'badge-ended', text: 'Ditolak' };
    default: return { class: 'badge-ended', text: status };
  }
}
