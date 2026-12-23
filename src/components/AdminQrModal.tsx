import { Download, ExternalLink, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { CafeTable } from '../shared/types';

interface AdminQrModalProps {
  table: CafeTable | null;
  onClose: () => void;
  onOpenTableLink: (qrToken: string) => void;
}

export function AdminQrModal({ table, onClose, onOpenTableLink }: AdminQrModalProps) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [tableUrl, setTableUrl] = useState<string>('');

  useEffect(() => {
    if (!table) {
      return;
    }
    const targetUrl = `${window.location.origin}/?qr=${encodeURIComponent(table.qr_token)}`;
    setTableUrl(targetUrl);
    QRCode.toDataURL(targetUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#283044',
        light: '#FFFFFF',
      },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [table]);

  if (!table) {
    return null;
  }

  const handleDownload = () => {
    if (!qrUrl) {
      return;
    }
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `qr-${table.table_number.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#283044]/35 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_20px_50px_rgba(40,48,68,0.18)] w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D8CFCB] flex items-center justify-between">
          <h2 id="qr-modal-title" className="font-display text-lg font-bold text-[#283044]">
            QR Code · {table.table_number}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau QR Code"
            className="p-1.5 rounded-lg text-[#556073] hover:text-[#283044] hover:bg-[#EBF5EE] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center space-y-5">
          <div className="inline-flex flex-col items-center p-5 rounded-2xl border border-[#D8CFCB] bg-[#F5FAF6]">
            {qrUrl && (
              <img
                src={qrUrl}
                alt={`QR Code untuk ${table.table_number}`}
                className="w-56 h-56 rounded-lg bg-white p-2 border border-[#D8CFCB]"
              />
            )}
            <p className="font-display text-base font-bold text-[#283044] mt-3">
              Ruang Seduh · {table.table_number}
            </p>
            <p className="font-mono-tabular text-xs text-[#556073] mt-1">{table.qr_token}</p>
          </div>

          <div className="text-left bg-[#F5FAF6] border border-[#D8CFCB] rounded-xl p-3">
            <p className="text-xs font-medium text-[#556073] mb-1">Tautan Pemesanan Meja:</p>
            <p className="font-mono-tabular text-xs text-[#283044] break-all">{tableUrl}</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh PNG</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTableLink(table.qr_token)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#D8CFCB] text-[#283044] hover:bg-[#F5FAF6] text-sm font-semibold transition-colors cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Uji Buka Meja</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
