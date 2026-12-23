import { ArrowRight, CheckCircle2, Clock, ReceiptText } from 'lucide-react';
import { formatRupiah } from '../shared/cafeLogic';
import type { OrderDetailView } from '../shared/types';

interface OrderConfirmationViewProps {
  confirmations: OrderDetailView[];
  onExploreMenu: () => void;
}

export function OrderConfirmationView({
  confirmations,
  onExploreMenu,
}: OrderConfirmationViewProps) {
  return (
    <section className="py-5 sm:py-8">
      <div className="max-w-[820px] mx-auto px-4 sm:px-6 space-y-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#283044] tracking-tight">
            Konfirmasi Pesanan
          </h1>
          <p className="text-xs sm:text-sm text-[#556073] mt-1">
            Nomor pesanan dan perkiraan waktu penyajian dari pesanan yang baru kamu buat.
          </p>
        </div>

        {confirmations.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#D8CFCB] shadow-[0_6px_24px_rgba(40,48,68,0.05)] p-8 sm:p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF5EE] text-[#698F3F] mx-auto flex items-center justify-center">
              <ReceiptText className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#283044]">
                Belum ada pesanan yang dibuat
              </h2>
              <p className="text-xs sm:text-sm text-[#556073] max-w-sm mx-auto leading-relaxed">
                Setelah kamu menyelesaikan checkout, nomor pesanan dan estimasi waktunya akan tampil
                di sini.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={onExploreMenu}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Pilih Menu Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {confirmations.map((entry) => (
              <article
                key={entry.order.id}
                className="bg-white rounded-3xl border border-[#D8CFCB] shadow-[0_6px_24px_rgba(40,48,68,0.05)] p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#283044]">
                      Pesananmu sudah diterima, {entry.order.customer_name}!
                    </h2>
                    <p className="text-xs sm:text-sm text-[#556073] mt-0.5">
                      Silakan tunggu dengan nyaman di {entry.order.table_number_snapshot}, tim kami
                      sedang menyiapkan pesananmu.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-[#D8CFCB] bg-[#F5FAF6] p-4">
                    <p className="text-xs text-[#556073]">Nomor Pesanan</p>
                    <p className="font-mono-tabular text-lg font-bold text-[#283044] mt-1">
                      {entry.order.order_number}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#D8CFCB] bg-[#F5FAF6] p-4">
                    <p className="text-xs text-[#556073]">Meja</p>
                    <p className="font-display text-lg font-bold text-[#283044] mt-1">
                      {entry.order.table_number_snapshot}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#D8CFCB] bg-[#F5FAF6] p-4">
                    <p className="text-xs text-[#556073]">Estimasi Waktu</p>
                    <p className="inline-flex items-center gap-1.5 font-display text-lg font-bold text-[#698F3F] tabular-nums mt-1">
                      <Clock className="w-4 h-4" />
                      <span>± {entry.order.estimated_minutes} menit</span>
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#D8CFCB] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F5FAF6] border-b border-[#D8CFCB] flex items-center justify-between text-xs font-semibold text-[#283044]">
                    <span>Rincian Menu</span>
                    <span>Antrean #{entry.queue.queue_number}</span>
                  </div>
                  <div className="divide-y divide-[#EBF5EE] px-4">
                    {entry.items.map((item) => (
                      <div key={item.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-medium text-[#283044]">
                            {item.product_name_snapshot}{' '}
                            <span className="text-[#556073] tabular-nums">× {item.quantity}</span>
                          </p>
                          {item.variant_snapshot && (
                            <p className="text-xs text-[#698F3F]">Varian: {item.variant_snapshot}</p>
                          )}
                        </div>
                        <span className="font-semibold text-[#283044] tabular-nums">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 py-3 bg-[#F5FAF6] border-t border-[#D8CFCB] space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[#556073]">
                      <span>Cara Pembayaran</span>
                      <span className="font-semibold text-[#283044]">
                        {entry.payment.method === 'qris' ? 'QRIS (Simulasi)' : 'Tunai'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#556073]">
                      <span>Status Pembayaran</span>
                      <span className="font-semibold text-[#698F3F]">
                        {entry.payment.status === 'paid'
                          ? 'Sudah dibayar (Simulasi)'
                          : 'Bayar di kasir / meja'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm font-bold text-[#283044] pt-1.5 border-t border-[#D8CFCB]">
                      <span>Total</span>
                      <span className="text-[#698F3F] tabular-nums">
                        {formatRupiah(entry.order.total_amount)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onExploreMenu}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>Pesan Menu Lainnya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
