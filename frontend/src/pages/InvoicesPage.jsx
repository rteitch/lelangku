import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { formatCurrency, formatDate } from '../utils/format';
import { FileText, CreditCard, Check, Clock, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInvoices();
  }, []);

  async function fetchInvoices() {
    try {
      const data = await api.getInvoices();
      setInvoices(data);
    } catch (err) {
      toast.error('Gagal memuat invoice');
    } finally {
      setLoading(false);
    }
  }

  async function handlePay(invoiceId) {
    if (!confirm('Konfirmasi pembayaran? (Demo: pembayaran akan langsung dikonfirmasi)')) return;
    try {
      await api.payInvoice(invoiceId, { paymentMethod: 'Transfer Bank' });
      toast.success('Pembayaran berhasil! 🎉');
      fetchInvoices();
    } catch (err) {
      toast.error(err.message);
    }
  }

  const statusConfig = {
    PENDING: { color: 'bg-warning-100 text-warning-700', icon: Clock, label: 'Menunggu Pembayaran' },
    PAID: { color: 'bg-success-100 text-success-700', icon: Check, label: 'Sudah Dibayar' },
    FAILED: { color: 'bg-danger-100 text-danger-700', icon: AlertCircle, label: 'Gagal' },
    REFUNDED: { color: 'bg-gray-100 text-gray-700', icon: AlertCircle, label: 'Dikembalikan' },
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
        <FileText className="w-6 h-6" /> Invoice
      </h1>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Memuat...</div>
      ) : invoices.length === 0 ? (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">Belum ada invoice</p>
          <p className="text-sm text-gray-400 mt-1">Invoice akan muncul setelah Anda memenangkan lelang</p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => {
            const config = statusConfig[inv.status] || statusConfig.PENDING;
            const StatusIcon = config.icon;
            return (
              <div key={inv.id} className="card p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm text-gray-500 font-mono">{inv.invoiceNumber}</p>
                    <h3 className="font-semibold text-gray-900 mt-1">{inv.lot?.title}</h3>
                  </div>
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1 ${config.color}`}>
                    <StatusIcon className="w-3.5 h-3.5" />
                    {config.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                  <div>
                    <p className="text-gray-500">Harga Lelang</p>
                    <p className="font-bold text-lg tabular-nums">{formatCurrency(inv.amount)}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Biaya Admin</p>
                    <p className="font-medium tabular-nums">{formatCurrency(inv.adminFee)}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Total Pembayaran</p>
                    <p className="font-bold text-xl text-primary-700 tabular-nums">{formatCurrency(inv.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Jatuh Tempo</p>
                    <p className="font-medium">{formatDate(inv.dueDate)}</p>
                  </div>
                </div>

                {inv.status === 'PAID' && (
                  <div className="bg-success-50 rounded-lg p-3 text-sm text-success-700 flex items-center gap-2">
                    <Check className="w-4 h-4" />
                    Dibayar pada {formatDate(inv.paidAt)} via {inv.paymentMethod}
                  </div>
                )}

                {inv.status === 'PENDING' && (
                  <button onClick={() => handlePay(inv.id)} className="btn-primary w-full flex items-center justify-center gap-2">
                    <CreditCard className="w-5 h-5" /> Bayar Sekarang (Demo)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}