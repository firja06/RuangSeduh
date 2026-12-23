import { ChevronsRight, Loader2 } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatRupiah } from '../shared/cafeLogic';

interface SwipeToPayProps {
  amount: number;
  labelPrefix?: string;
  loading?: boolean;
  disabled?: boolean;
  onComplete: () => Promise<boolean> | boolean;
}

const THUMB_SIZE = 48;
const TRACK_PADDING = 6;
const COMPLETE_RATIO = 0.8;

export function SwipeToPay({
  amount,
  labelPrefix = 'Geser untuk bayar',
  loading = false,
  disabled = false,
  onComplete,
}: SwipeToPayProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragX, setDragX] = useState(0);
  const [maxTravel, setMaxTravel] = useState(220);
  const [dragging, setDragging] = useState(false);
  const startPointerX = useRef(0);
  const startDragX = useRef(0);

  const measureTravel = () => {
    const width = trackRef.current?.clientWidth ?? 320;
    return Math.max(120, width - THUMB_SIZE - TRACK_PADDING * 2);
  };

  useEffect(() => {
    const update = () => setMaxTravel(measureTravel());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!loading) {
      setDragX(0);
      setDragging(false);
    }
  }, [loading]);

  const progress = maxTravel > 0 ? Math.min(1, Math.max(0, dragX / maxTravel)) : 0;

  const triggerComplete = async () => {
    setDragging(false);
    setDragX(maxTravel);
    const ok = await onComplete();
    if (!ok) {
      setDragX(0);
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (loading || disabled) return;
    const travel = measureTravel();
    setMaxTravel(travel);
    startPointerX.current = e.clientX;
    startDragX.current = dragX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!dragging || loading || disabled) return;
    const delta = e.clientX - startPointerX.current;
    const next = Math.min(maxTravel, Math.max(0, startDragX.current + delta));
    setDragX(next);
  };

  const handlePointerUp = async (e: PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    if (dragX >= maxTravel * COMPLETE_RATIO) {
      await triggerComplete();
    } else {
      setDragX(0);
    }
  };

  const handlePointerCancel = () => {
    setDragging(false);
    setDragX(0);
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLButtonElement>) => {
    if (loading || disabled) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      const travel = measureTravel();
      setMaxTravel(travel);
      await triggerComplete();
    }
  };

  const promptText = dragging
    ? progress >= COMPLETE_RATIO
      ? 'Lepas untuk membayar!'
      : 'Geser sampai ujung ya'
    : `${labelPrefix} · ${formatRupiah(amount)}`;

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full py-2 flex flex-col items-center justify-center gap-2.5"
      >
        <div className="w-12 h-12 rounded-full border-4 border-[#EBF5EE] border-t-[#698F3F] animate-spin flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-[#698F3F] opacity-0" aria-hidden="true" />
        </div>
        <p className="text-xs font-medium text-[#556073]">Memproses pembayaran...</p>
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      className={`relative w-full h-[60px] rounded-full p-1.5 flex items-center select-none overflow-hidden transition-colors ${
        disabled ? 'bg-[#D8CFCB] cursor-not-allowed' : 'bg-[#283044]'
      }`}
    >
      {/* Progressive green fill behind thumb */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 rounded-full bg-[#698F3F]/30 ${
          dragging ? '' : 'transition-all duration-300 ease-out'
        }`}
        style={{ width: `${Math.min(100, ((dragX + THUMB_SIZE + TRACK_PADDING) / (maxTravel + THUMB_SIZE + TRACK_PADDING * 2)) * 100)}%` }}
      />

      {/* Centered Dynamic Prompt */}
      <span
        aria-hidden="true"
        className="w-full text-center text-xs sm:text-sm font-semibold text-white pl-12 pr-4 truncate pointer-events-none transition-opacity"
        style={{ opacity: Math.max(0.35, 1 - progress * 0.55) }}
      >
        {promptText}
      </span>

      {/* Draggable Circular Thumb */}
      <button
        type="button"
        role="slider"
        aria-label={`${labelPrefix} total ${formatRupiah(amount)}. Geser ke kanan atau tekan Enter untuk bayar.`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        disabled={disabled}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        style={{
          transform: `translate3d(${dragX}px, 0, 0)`,
          touchAction: 'none',
        }}
        className={`absolute left-1.5 top-1.5 w-12 h-12 rounded-full bg-[#698F3F] hover:bg-[#567633] text-white shadow-[0_4px_12px_rgba(0,0,0,0.28)] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
          dragging ? 'scale-105 cursor-grabbing' : 'transition-transform duration-300 ease-out cursor-grab'
        }`}
      >
        <ChevronsRight className="w-5 h-5" />
      </button>
    </div>
  );
}
