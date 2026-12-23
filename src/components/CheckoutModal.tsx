import {
  ArrowLeft,
  Banknote,
  Clock,
  FileText,
  Loader2,
  Lock,
  MapPin,
  QrCode,
  ScanLine,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import {
  calculateCartTotals,
  formatCountdown,
  formatRupiah,
  PAYMENT_TIMEOUT_SECONDS,
  validateCheckoutPayload,
} from '../shared/cafeLogic';
import type {
  CafeTable,
  CartItem,
  OrderDetailView,
  PaymentMethod,
  Product,
} from '../shared/types';
import { PaymentSuccessView } from './PaymentSuccessView';
import { ProductMedia } from './ProductMedia';
import { SwipeToPay } from './SwipeToPay';

interface CheckoutModalProps {
  isOpen: boolean;
  items: CartItem[];
  products: Product[];
  orderNote?: string;
  qrLocked: boolean;
  qrToken: string | null;
  selectedTable: CafeTable | null;
  availableTables: CafeTable[];
  onSelectDemoTable: (tableId: string) => void;
  onClose: () => void;
  onOrderSuccess: (orderResult: OrderDetailView) => void;
  onViewOrderConfirmation: () => void;
}

export function CheckoutModal({
  isOpen,
  items,
  products,
  orderNote = '',
  qrLocked,
  qrToken,
  selectedTable,
  availableTables,
  onSelectDemoTable,
  onClose,
  onOrderSuccess,
  onViewOrderConfirmation,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [showMethodPicker, setShowMethodPicker] = useState(false);

  const [step, setStep] = useState<'form' | 'qris-sim' | 'receipt' | 'failed'>('form');
  const [qrisDataUrl, setQrisDataUrl] = useState<string>('');
  const [previewEstimate, setPreviewEstimate] = useState<number>(0);
  const [receipt, setReceipt] = useState<OrderDetailView | null>(null);
  const [qrisCountdown, setQrisCountdown] = useState<number>(4);
  const [qrisRetryTick, setQrisRetryTick] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(PAYMENT_TIMEOUT_SECONDS);
  const [timerSession, setTimerSession] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qrisSubmittedRef = useRef(false);
  const deadlineRef = useRef<number | null>(null);
  const wasOpenRef = useRef(false);
  const buildPayload = (qrisConfirmed: boolean) => ({
    customer_name: customerName.trim(),
    customer_phone: customerPhone.trim(),
    customer_email: customerEmail.trim(),
    table_id: !qrLocked ? selectedTable?.id : undefined,
    qr_token: qrLocked && qrToken ? qrToken : undefined,
    payment_method: paymentMethod,
    qris_simulated_confirmed: qrisConfirmed,
    items: items.map((item) => ({
      product_id: item.productId,
      variant: item.variant,
      quantity: item.quantity,
    })),
  });
  const buildPayloadRef = useRef(buildPayload);
  buildPayloadRef.current = buildPayload;
  const onOrderSuccessRef = useRef(onOrderSuccess);
  onOrderSuccessRef.current = onOrderSuccess;

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      deadlineRef.current = Date.now() + PAYMENT_TIMEOUT_SECONDS * 1000;
      setRemainingSeconds(PAYMENT_TIMEOUT_SECONDS);
      setError(null);
      setShowTablePicker(false);
      setShowMethodPicker(false);
      if (items.length > 0 && (step === 'receipt' || step === 'failed')) {
        setStep('form');
        setReceipt(null);
      }
    }
    if (!isOpen) {
      deadlineRef.current = null;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, items.length, step]);

  useEffect(() => {
    if (!isOpen || timerSession === 0) return;
    deadlineRef.current = Date.now() + PAYMENT_TIMEOUT_SECONDS * 1000;
    setRemainingSeconds(PAYMENT_TIMEOUT_SECONDS);
  }, [isOpen, timerSession]);

  useEffect(() => {
    if (!isOpen || (step !== 'form' && step !== 'qris-sim')) {
      return;
    }

    if (deadlineRef.current === null) {
      deadlineRef.current = Date.now() + PAYMENT_TIMEOUT_SECONDS * 1000;
    }

    const tick = () => {
      const deadline = deadlineRef.current;
      if (deadline === null) return false;
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        qrisSubmittedRef.current = true;
        setLoading(false);
        setError(null);
        setStep('failed');
        return true;
      }
      return false;
    };

    if (tick()) return;

    const timerId = window.setInterval(() => {
      if (tick()) {
        window.clearInterval(timerId);
      }
    }, 500);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isOpen, step, timerSession]);

  useEffect(() => {
    if (!isOpen || step !== 'qris-sim') {
      qrisSubmittedRef.current = false;
      return;
    }

    const totalMs = 4000;
    const totalSeconds = Math.ceil(totalMs / 1000);
    let cancelled = false;
    qrisSubmittedRef.current = false;
    setError(null);
    setLoading(false);
    setQrisCountdown(totalSeconds);

    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
      setQrisCountdown(remaining);
    }, 250);

    const timeoutId = window.setTimeout(async () => {
      if (cancelled || qrisSubmittedRef.current) return;
      if (deadlineRef.current !== null && Date.now() >= deadlineRef.current) {
        qrisSubmittedRef.current = true;
        window.clearInterval(intervalId);
        setRemainingSeconds(0);
        setLoading(false);
        setError(null);
        setStep('failed');
        return;
      }
      qrisSubmittedRef.current = true;
      window.clearInterval(intervalId);
      setQrisCountdown(0);
      setLoading(true);
      try {
        const created = await api.createOrder(buildPayloadRef.current(true));
        if (cancelled) return;
        setReceipt(created);
        setStep('receipt');
        onOrderSuccessRef.current(created);
      } catch (err) {
        if (cancelled) return;
        qrisSubmittedRef.current = false;
        setError(
          err instanceof Error
            ? err.message
            : 'Verifikasi QRIS belum berhasil. Silakan coba lagi.',
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, totalMs);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [isOpen, step, qrisRetryTick]);

  if (!isOpen) {
    return null;
  }

  const { totalItems, subtotal } = calculateCartTotals(items);

  const handleSlideCheckout = async (): Promise<boolean> => {
    setError(null);

    if (deadlineRef.current !== null && Date.now() >= deadlineRef.current) {
      setRemainingSeconds(0);
      setStep('failed');
      return false;
    }

    if (!selectedTable) {
      setError('Pilih nomor meja dulu ya sebelum melanjutkan.');
      setShowTablePicker(true);
      return false;
    }

    const payload = buildPayload(false);
    const validationResult = validateCheckoutPayload({
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      customer_email: payload.customer_email,
      payment_method: payload.payment_method,
      items: payload.items,
    });
    if (!validationResult.ok) {
      setError(validationResult.error);
      return false;
    }

    setLoading(true);
    try {
      if (paymentMethod === 'qris') {
        const validation = await api.validateCheckout(payload);
        setPreviewEstimate(validation.estimated_minutes);
        const simString = `SIMULASI-QRIS|RUANG-SEDUH|${selectedTable.table_number}|RP${validation.total_amount}|${Date.now()}`;
        const url = await QRCode.toDataURL(simString, {
          width: 240,
          margin: 2,
          color: { dark: '#283044', light: '#FFFFFF' },
        });
        setQrisDataUrl(url);
        setStep('qris-sim');
        return true;
      }

      const created = await api.createOrder(payload);
      setReceipt(created);
      setStep('receipt');
      onOrderSuccess(created);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Pesanan belum berhasil dibuat. Coba lagi ya.',
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep('form');
    setReceipt(null);
    setError(null);
    onClose();
  };

  const handleDoneToOrders = () => {
    setStep('form');
    setReceipt(null);
    setError(null);
    onViewOrderConfirmation();
  };

  const handleRetryPayment = () => {
    qrisSubmittedRef.current = false;
    deadlineRef.current = Date.now() + PAYMENT_TIMEOUT_SECONDS * 1000;
    setError(null);
    setReceipt(null);
    setLoading(false);
    setRemainingSeconds(PAYMENT_TIMEOUT_SECONDS);
    setTimerSession((prev) => prev + 1);
    setStep('form');
  };

  const isTimerUrgent = remainingSeconds <= 30;
  const countdownText = formatCountdown(remainingSeconds);

  const timerBanner = (
    <div
      role="timer"
      aria-live={isTimerUrgent ? 'assertive' : 'off'}
      className={`px-4 py-2 flex items-center justify-between gap-2 text-xs border-b shrink-0 transition-colors ${
        isTimerUrgent
          ? 'bg-[#FEF3F2] border-[#F3B7B2] text-[#B42318]'
          : 'bg-[#EBF5EE] border-[#D8CFCB]/70 text-[#283044]'
      }`}
    >
      <span className="inline-flex items-center gap-1.5 font-medium">
        <Clock
          className={`w-3.5 h-3.5 shrink-0 ${isTimerUrgent ? 'text-[#B42318]' : 'text-[#698F3F]'}`}
        />
        <span>
          {isTimerUrgent ? 'Segera selesaikan pembayaran' : 'Batas waktu pembayaran'}
        </span>
      </span>
      <span className="font-display font-extrabold tabular-nums tracking-wide shrink-0">
        {countdownText}
      </span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#283044]/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        step === 'form'
          ? 'Checkout'
          : step === 'qris-sim'
            ? 'Pembayaran QRIS Simulasi'
            : step === 'failed'
              ? 'Pembayaran Gagal'
              : 'Pembayaran Berhasil'
      }
    >
      <div className="bg-white sm:rounded-3xl border-0 sm:border sm:border-[#D8CFCB] shadow-[0_24px_60px_rgba(40,48,68,0.24)] w-full max-w-[460px] h-full sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden">
        {step === 'receipt' && receipt ? (
          <PaymentSuccessView receipt={receipt} onDone={handleDoneToOrders} />
        ) : step === 'failed' ? (
          <>
            <div className="bg-white border-b border-[#EBF5EE] px-4 h-14 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={handleClose}
                aria-label="Kembali ke keranjang"
                className="w-9 h-9 -ml-1 rounded-xl flex items-center justify-center text-[#283044] hover:bg-[#EBF5EE] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#283044]">
                Pembayaran Gagal
              </h2>
              <span className="w-9" aria-hidden="true" />
            </div>

            <div className="flex-1 overflow-y-auto bg-[#F7FAF8] px-5 py-8 flex flex-col items-center justify-center text-center gap-5">
              <div className="w-20 h-20 rounded-full bg-[#FEF3F2] border border-[#F3B7B2] flex items-center justify-center text-[#B42318]">
                <XCircle className="w-10 h-10" />
              </div>

              <div className="space-y-2 max-w-xs">
                <h3 className="font-display text-2xl font-extrabold text-[#283044]">
                  Pembayaran gagal
                </h3>
                <p className="text-sm text-[#556073] leading-relaxed">
                  Waktu pembayaran 3 menit telah habis. Pesanan belum dibuat dan stok belum
                  terpotong.
                </p>
              </div>

              <div className="w-full max-w-xs bg-white rounded-2xl border border-[#D8CFCB] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#556073]">
                  <span>Meja</span>
                  <span className="font-semibold text-[#283044]">
                    {selectedTable?.table_number ?? 'Belum dipilih'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#556073]">
                  <span>Total pesanan</span>
                  <span className="font-display font-bold text-[#283044] tabular-nums">
                    {formatRupiah(subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#556073]">
                  <span>Status</span>
                  <span className="font-semibold text-[#B42318]">Waktu habis (00:00)</span>
                </div>
              </div>
            </div>

            <div className="bg-white border-t border-[#EBF5EE] px-4 sm:px-5 pt-4 pb-safe-modal space-y-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRetryPayment}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-[#D8CFCB] bg-white hover:bg-[#F5FAF6] text-[#283044] text-sm font-semibold transition-colors cursor-pointer"
              >
                Kembali ke Keranjang
              </button>
            </div>
          </>
        ) : step === 'qris-sim' ? (
          <>
            {/* QRIS Step Top Bar */}
            <div className="bg-white border-b border-[#EBF5EE] px-4 h-14 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError(null);
                }}
                aria-label="Kembali ke checkout"
                className="w-9 h-9 -ml-1 rounded-xl flex items-center justify-center text-[#283044] hover:bg-[#EBF5EE] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#283044]">
                Pembayaran QRIS
              </h2>
              <span className="w-9" aria-hidden="true" />
            </div>
            {timerBanner}

            <div className="flex-1 overflow-y-auto bg-[#F7FAF8] px-4 sm:px-5 py-6 flex flex-col items-center justify-center gap-4 text-center">
              <div className="space-y-1.5 max-w-xs">
                <div className="inline-flex items-center justify-center gap-2 text-[#354E20]">
                  <ScanLine className="w-5 h-5 text-[#698F3F]" />
                  <h3 className="font-display text-lg font-extrabold text-[#283044]">
                    Scan QRIS untuk membayar
                  </h3>
                </div>
                <p className="text-xs text-[#556073] leading-relaxed">
                  Arahkan aplikasi e-wallet atau mobile banking ke kode QR di bawah ini.
                </p>
              </div>

              <div className="inline-flex flex-col items-center p-5 rounded-3xl border border-[#D8CFCB] bg-white shadow-[0_6px_24px_rgba(40,48,68,0.06)]">
                {qrisDataUrl && (
                  <img
                    src={qrisDataUrl}
                    alt="Kode QRIS Simulasi Ruang Seduh"
                    className="w-52 h-52"
                  />
                )}
                <p className="font-display text-sm font-bold text-[#283044] mt-3">
                  Ruang Seduh · {selectedTable?.table_number}
                </p>
                <p className="text-xl font-extrabold text-[#698F3F] tabular-nums mt-1">
                  {formatRupiah(subtotal)}
                </p>
                <p className="text-xs text-[#556073] mt-1 tabular-nums">
                  Perkiraan waktu siap: ± {previewEstimate} menit
                </p>
              </div>

              <p className="max-w-xs text-[11px] text-[#556073] leading-relaxed">
                Simulasi QRIS — tidak terhubung ke perbankan asli. Halaman akan otomatis berpindah
                ke <strong className="text-[#283044]">Pembayaran berhasil</strong> setelah QR
                terdeteksi.
              </p>

              {error && (
                <div
                  role="alert"
                  className="w-full max-w-xs rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] px-4 py-3 text-xs font-medium text-[#B42318]"
                >
                  {error}
                </div>
              )}
            </div>

            <div className="bg-white border-t border-[#EBF5EE] px-4 sm:px-5 pt-4 pb-safe-modal space-y-2.5 shrink-0">
              {error ? (
                <button
                  type="button"
                  onClick={() => setQrisRetryTick((prev) => prev + 1)}
                  className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  Coba lagi
                </button>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#283044]">
                      <Loader2 className="w-4 h-4 text-[#698F3F] animate-spin shrink-0" />
                      <span>
                        {loading
                          ? 'Memproses pembayaran...'
                          : 'Menunggu pembayaran QRIS...'}
                      </span>
                    </div>
                    {!loading && (
                      <span className="text-[11px] font-semibold text-[#698F3F] tabular-nums shrink-0">
                        ± {qrisCountdown} dtk
                      </span>
                    )}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#EBF5EE] overflow-hidden">
                    <div
                      className="h-full bg-[#698F3F] rounded-full transition-all duration-300 ease-out"
                      style={{
                        width: loading
                          ? '100%'
                          : `${Math.min(100, Math.max(8, ((4 - qrisCountdown) / 4) * 100))}%`,
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Checkout Header (<- Checkout) */}
            <div className="bg-white border-b border-[#EBF5EE] px-4 h-14 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={handleClose}
                aria-label="Kembali ke keranjang"
                className="w-9 h-9 -ml-1 rounded-xl flex items-center justify-center text-[#283044] hover:bg-[#EBF5EE] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#283044]">
                Checkout
              </h2>
              <span className="w-9" aria-hidden="true" />
            </div>
            {timerBanner}

            {/* Scrollable Checkout Body */}
            <div className="flex-1 overflow-y-auto bg-[#F7FAF8] px-4 sm:px-5 py-4 space-y-4">
              {/* 1. Meja Card (Video "Antar ke rumah | Ubah") */}
              <div className="bg-white rounded-2xl border border-[#D8CFCB] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#283044]">Antar ke Meja</p>
                      <p className="text-xs text-[#556073] truncate">
                        {selectedTable
                          ? `${selectedTable.table_number} · Ruang Seduh`
                          : 'Belum ada meja dipilih'}
                      </p>
                    </div>
                  </div>

                  {qrLocked ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#698F3F] shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>QR Meja</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowTablePicker((prev) => !prev)}
                      className="text-xs font-bold text-[#698F3F] hover:text-[#567633] px-2 py-1 rounded-lg hover:bg-[#EBF5EE] transition-colors shrink-0 cursor-pointer"
                    >
                      {showTablePicker ? 'Tutup' : 'Ubah'}
                    </button>
                  )}
                </div>

                {!qrLocked && showTablePicker && (
                  <div className="pt-2 border-t border-[#EBF5EE]">
                    <select
                      aria-label="Pilih nomor meja sementara untuk checkout"
                      value={selectedTable?.id ?? ''}
                      onChange={(e) => {
                        onSelectDemoTable(e.target.value);
                        setShowTablePicker(false);
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#D8CFCB] bg-[#F7FAF8] text-xs sm:text-sm font-semibold text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    >
                      <option value="" disabled>
                        Pilih Meja
                      </option>
                      {availableTables.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.table_number}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 2. Customer Inputs Card */}
              <div className="bg-white rounded-2xl border border-[#D8CFCB] p-3.5 space-y-2.5">
                <p className="font-display text-xs font-bold text-[#283044]">Data Pemesan</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-[11px] font-semibold text-[#556073] mb-1"
                    >
                      Nama Kamu <span className="text-[#B42318]">*</span>
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Contoh: Nadia Putri"
                      className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] bg-[#F7FAF8] focus:bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-[11px] font-semibold text-[#556073] mb-1"
                    >
                      Nomor HP <span className="text-[#B42318]">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="081234567890"
                      className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] bg-[#F7FAF8] focus:bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-email"
                      className="block text-[11px] font-semibold text-[#556073] mb-1"
                    >
                      Email <span className="font-normal">(opsional)</span>
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full h-10 px-3 rounded-xl border border-[#D8CFCB] bg-[#F7FAF8] focus:bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Pesanan Kamu (Video item rows + subtotal + total) */}
              <div className="bg-white rounded-2xl border border-[#D8CFCB] p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#283044]">
                    Pesanan kamu
                  </h3>
                  <span className="text-xs text-[#556073] tabular-nums">{totalItems} item</span>
                </div>

                <div className="space-y-3">
                  {items.map((item) => {
                    const matchedProduct = productMap.get(item.productId);
                    const mediaProduct = matchedProduct ?? {
                      id: item.productId,
                      name: item.productName,
                      image_url: item.imageUrl,
                      category_id: 'cat-coffee',
                    };
                    return (
                      <div key={item.key} className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#F5FAF6] border border-[#EBF5EE] shrink-0">
                          <ProductMedia product={mediaProduct} className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-display text-xs sm:text-sm font-bold text-[#283044] truncate">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-[#556073] truncate">
                            {item.quantity}x
                            {item.variant ? ` · ${item.variant}` : ''}
                            {item.note ? ` · "${item.note}"` : ''}
                          </p>
                        </div>
                        <span className="font-display text-xs sm:text-sm font-bold text-[#283044] tabular-nums shrink-0">
                          {formatRupiah(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {orderNote.trim() && (
                  <div className="rounded-xl bg-[#F5FAF6] border border-[#EBF5EE] px-3 py-2 flex items-center gap-2 text-xs text-[#283044]">
                    <FileText className="w-3.5 h-3.5 text-[#698F3F] shrink-0" />
                    <span className="truncate">Catatan: {orderNote.trim()}</span>
                  </div>
                )}

                <div className="border-t border-dashed border-[#D8CFCB] pt-3 space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center justify-between text-[#556073]">
                    <span>Subtotal ({totalItems} item)</span>
                    <span className="font-semibold text-[#283044] tabular-nums">
                      {formatRupiah(subtotal)}
                    </span>
                  </div>
                  <div className="border-t border-[#EBF5EE] pt-2.5 flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-[#283044]">
                      Total bayar
                    </span>
                    <span className="font-display text-base sm:text-lg font-extrabold text-[#283044] tabular-nums">
                      {formatRupiah(subtotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. Payment Method Selector (Video "FoodPay | Ganti") */}
              <div className="bg-white rounded-2xl border border-[#D8CFCB] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                      {paymentMethod === 'qris' ? (
                        <QrCode className="w-4 h-4" />
                      ) : (
                        <Banknote className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#283044]">
                        {paymentMethod === 'qris' ? 'QRIS (Simulasi)' : 'Tunai'}
                      </p>
                      <p className="text-xs text-[#556073] truncate">
                        {paymentMethod === 'qris'
                          ? 'Scan QRIS, otomatis selesai saat dibayar'
                          : 'Bayar langsung di kasir atau meja'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMethodPicker((prev) => !prev)}
                    className="text-xs font-bold text-[#698F3F] hover:text-[#567633] px-2 py-1 rounded-lg hover:bg-[#EBF5EE] transition-colors shrink-0 cursor-pointer"
                  >
                    {showMethodPicker ? 'Tutup' : 'Ganti'}
                  </button>
                </div>

                {showMethodPicker && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-[#EBF5EE]">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('qris');
                        setShowMethodPicker(false);
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'qris'
                          ? 'border-[#698F3F] bg-[#EBF5EE]/80'
                          : 'border-[#D8CFCB] bg-white hover:bg-[#F5FAF6]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#283044]">
                        <QrCode className="w-3.5 h-3.5 text-[#698F3F]" />
                        <span>QRIS (Simulasi)</span>
                      </div>
                      <p className="text-[11px] text-[#556073] mt-1">Scan QRIS langsung</p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('tunai');
                        setShowMethodPicker(false);
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        paymentMethod === 'tunai'
                          ? 'border-[#698F3F] bg-[#EBF5EE]/80'
                          : 'border-[#D8CFCB] bg-white hover:bg-[#F5FAF6]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-display text-xs font-bold text-[#283044]">
                        <Banknote className="w-3.5 h-3.5 text-[#698F3F]" />
                        <span>Tunai</span>
                      </div>
                      <p className="text-[11px] text-[#556073] mt-1">Bayar di kasir / meja</p>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Swipe-to-Pay Dock */}
            <div className="bg-white border-t border-[#EBF5EE] px-4 sm:px-5 pt-3 pb-safe-modal space-y-2.5 shrink-0">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] px-3.5 py-2.5 text-xs font-medium text-[#B42318]"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#556073]">
                <Lock className="w-3 h-3 text-[#698F3F]" />
                <span>Pembayaran aman &amp; terenkripsi</span>
              </div>

              <SwipeToPay
                amount={subtotal}
                labelPrefix="Geser untuk bayar"
                loading={loading}
                disabled={items.length === 0}
                onComplete={handleSlideCheckout}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
