import { AlertCircle, Lock, QrCode } from 'lucide-react';
import type { CafeTable } from '../shared/types';

interface TableContextBarProps {
  qrLocked: boolean;
  qrError: string | null;
  selectedTable: CafeTable | null;
  availableTables: CafeTable[];
  onSelectDemoTable: (tableId: string) => void;
}

export function TableContextBar({
  qrLocked,
  qrError,
  selectedTable,
  availableTables,
  onSelectDemoTable,
}: TableContextBarProps) {
  return (
    <div className="bg-[#EBF5EE] pt-3 pb-1 sm:py-3.5">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_2px_10px_rgba(40,48,68,0.04)] px-3.5 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2.5">
          {qrError ? (
            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#B42318] min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{qrError}</span>
            </div>
          ) : qrLocked && selectedTable ? (
            <div className="flex items-center justify-between gap-3 w-full">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#283044] min-w-0">
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </span>
                <div className="min-w-0 truncate">
                  <span className="font-bold">{selectedTable.table_number}</span>
                  <span className="text-[#BFA89E] mx-1.5">·</span>
                  <span className="text-[#556073]">Terhubung via QR</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#698F3F] shrink-0">
                <Lock className="w-3.5 h-3.5" />
                <span>Terkunci</span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#283044] min-w-0">
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </span>
              <span className="text-[#556073] truncate">
                <span className="sm:hidden">Meja sementara</span>
                <span className="hidden sm:inline">
                  Membuka tanpa scan QR? Pilih meja sementara untuk mencoba pemesanan:
                </span>
              </span>
            </div>
          )}

          {!qrLocked && (
            <div className="flex items-center gap-2 shrink-0">
              <label htmlFor="demo-table-select" className="sr-only">
                Pilih nomor meja sementara
              </label>
              <select
                id="demo-table-select"
                value={selectedTable?.id ?? ''}
                onChange={(e) => onSelectDemoTable(e.target.value)}
                className="min-h-[36px] sm:min-h-[38px] px-3 rounded-xl border border-[#D8CFCB] bg-[#F5FAF6] text-xs sm:text-sm font-semibold text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
              >
                <option value="" disabled>
                  Pilih Meja
                </option>
                {availableTables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.table_number}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
