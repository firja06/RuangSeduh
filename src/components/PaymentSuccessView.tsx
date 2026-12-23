import { Check, ChevronDown, Clock } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { formatRupiah } from '../shared/cafeLogic';
import type { OrderDetailView } from '../shared/types';

interface PaymentSuccessViewProps {
  receipt: OrderDetailView;
  onDone: () => void;
}

const CONFETTI_PIECES = [
  { left: '12%', dx: '-28px', rot: '-240deg', delay: '0.02s', dur: '1.8s', color: '#FFFFFF' },
  { left: '20%', dx: '18px', rot: '280deg', delay: '0.08s', dur: '2.0s', color: '#DC9E82' },
  { left: '28%', dx: '-18px', rot: '340deg', delay: '0.04s', dur: '1.7s', color: '#EBF5EE' },
  { left: '36%', dx: '26px', rot: '-300deg', delay: '0.12s', dur: '1.9s', color: '#283044' },
  { left: '44%', dx: '-12px', rot: '260deg', delay: '0.01s', dur: '1.75s', color: '#FFFFFF' },
  { left: '52%', dx: '14px', rot: '-260deg', delay: '0.06s', dur: '2.05s', color: '#DC9E82' },
  { left: '60%', dx: '-22px', rot: '310deg', delay: '0.1s', dur: '1.85s', color: '#EBF5EE' },
  { left: '68%', dx: '24px', rot: '-290deg', delay: '0.03s', dur: '1.95s', color: '#FFFFFF' },
  { left: '76%', dx: '-16px', rot: '350deg', delay: '0.09s', dur: '1.8s', color: '#283044' },
  { left: '84%', dx: '20px', rot: '-220deg', delay: '0.05s', dur: '2.1s', color: '#DC9E82' },
  { left: '90%', dx: '-24px', rot: '290deg', delay: '0.11s', dur: '1.75s', color: '#FFFFFF' },
];

export function PaymentSuccessView({ receipt, onDone }: PaymentSuccessViewProps) {
  const [displayAmount, setDisplayAmount] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const targetAmount = receipt.order.total_amount;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || targetAmount <= 0) {
      setDisplayAmount(targetAmount);
      return;
    }

    let rafId = 0;
    const duration = 680;
    const start = performance.now();

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayAmount(Math.round(targetAmount * eased));
      if (elapsed < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [targetAmount]);

  const formattedTime = new Date(receipt.order.created_at).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isPaid = receipt.payment.status === 'paid';

  return (
    <div className="relative flex flex-col flex-1 min-h-full bg-[#698F3F] text-white overflow-hidden">
      {/* Confetti Burst Layer */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 overflow-hidden">
        {CONFETTI_PIECES.map((piece, idx) => {
          const style: CSSProperties = {
            left: piece.left,
            top: '28px',
            backgroundColor: piece.color,
            ['--confetti-dx' as string]: piece.dx,
            ['--confetti-rot' as string]: piece.rot,
            ['--confetti-delay' as string]: piece.delay,
            ['--confetti-dur' as string]: piece.dur,
          };
          return (
            <span
              key={idx}
              style={style}
              className="animate-rs-confetti absolute w-2.5 h-3.5 rounded-[3px] shadow-xs"
            />
          );
        })}
      </div>

      {/* Main Centered Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-5 pt-10 pb-6 flex flex-col items-center">
        <div className="w-16 h-16 rounded-full bg-white text-[#698F3F] shadow-[0_10px_28px_rgba(40,48,68,0.22)] flex items-center justify-center animate-rs-pop">
          <Check className="w-8 h-8" strokeWidth={3} />
        </div>

        <h2 className="font-display text-lg sm:text-xl font-bold text-white mt-5 text-center">
          {isPaid ? 'Pembayaran berhasil!' : 'Pesanan berhasil dibuat!'}
        </h2>

        <p className="font-display text-3xl sm:text-4xl font-extrabold text-white tabular-nums mt-1.5 tracking-tight text-center">
          {formatRupiah(displayAmount)}
        </p>

        <p className="text-xs text-white/85 mt-1.5 text-center">
          {receipt.payment.method === 'qris' ? 'QRIS (Simulasi)' : 'Tunai di Kasir/Meja'} ·{' '}
          {formattedTime}
        </p>

        {/* White Order & Expandable Rincian Card */}
        <div className="w-full bg-white text-[#283044] rounded-2xl shadow-[0_12px_32px_rgba(40,48,68,0.16)] p-4 sm:p-5 mt-7 space-y-3">
          <div className="space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#556073]">No. pesanan</span>
              <span className="font-mono-tabular font-bold text-[#283044]">
                {receipt.order.order_number}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#556073]">Meja &amp; Antrean</span>
              <span className="font-semibold text-[#283044] tabular-nums">
                {receipt.order.table_number_snapshot} · #{receipt.queue.queue_number}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#556073]">Estimasi siap</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#698F3F] tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                ± {receipt.order.estimated_minutes} menit
              </span>
            </div>
          </div>

          <div className="border-t border-[#EBF5EE] pt-3">
            <button
              type="button"
              onClick={() => setDetailsOpen((prev) => !prev)}
              aria-expanded={detailsOpen}
              className="w-full flex items-center justify-between text-xs sm:text-sm font-bold text-[#283044] py-1 cursor-pointer"
            >
              <span>Rincian pembayaran</span>
              <ChevronDown
                className={`w-4 h-4 text-[#556073] transition-transform duration-200 ${
                  detailsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {detailsOpen && (
              <div className="pt-2.5 mt-2 border-t border-dashed border-[#D8CFCB] space-y-2 text-xs">
                {receipt.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-[#283044]">
                        {item.product_name_snapshot}{' '}
                        <span className="text-[#556073] tabular-nums">× {item.quantity}</span>
                      </p>
                      {item.variant_snapshot && (
                        <p className="text-[11px] text-[#698F3F]">Varian: {item.variant_snapshot}</p>
                      )}
                    </div>
                    <span className="font-semibold text-[#283044] tabular-nums shrink-0">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}

                <div className="pt-2 border-t border-[#EBF5EE] flex items-center justify-between font-bold text-sm text-[#283044]">
                  <span>Total bayar</span>
                  <span className="tabular-nums text-[#698F3F]">
                    {formatRupiah(receipt.order.total_amount)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom White Selesai Button */}
      <div className="relative z-10 px-5 pt-2 pb-safe-modal shrink-0">
        <button
          type="button"
          onClick={onDone}
          className="w-full min-h-[48px] px-5 py-3.5 rounded-full bg-white hover:bg-[#EBF5EE] text-[#698F3F] text-sm font-bold shadow-[0_6px_20px_rgba(40,48,68,0.16)] transition-colors cursor-pointer"
        >
          Selesai
        </button>
      </div>
    </div>
  );
}
