import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { api } from '../services/api';

interface AdminAuthProps {
  setupRequired: boolean;
  onAuthenticated: (token: string, admin: { id: string; username: string; name: string }) => void;
  onBackToCustomer: () => void;
}

export function AdminAuth({ setupRequired, onAuthenticated, onBackToCustomer }: AdminAuthProps) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (setupRequired) {
        const res = await api.admin.setup({ name, username, password });
        onAuthenticated(res.token, res.admin);
      } else {
        const res = await api.admin.login({ username, password });
        onAuthenticated(res.token, res.admin);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentikasi gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EBF5EE] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-5">
        <button
          type="button"
          onClick={onBackToCustomer}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#556073] hover:text-[#283044] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Ruang Seduh</span>
        </button>

        <div className="bg-white rounded-2xl border border-[#D8CFCB] shadow-[0_12px_36px_rgba(40,48,68,0.08)] p-8 space-y-6">
          <div className="space-y-2">
            <div className="w-11 h-11 rounded-xl bg-[#EBF5EE] text-[#698F3F] flex items-center justify-center mb-3">
              {setupRequired ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#283044]">
              {setupRequired ? 'Buat Akun Admin Ruang Seduh' : 'Login Admin Ruang Seduh'}
            </h1>
            <p className="text-sm text-[#556073]">
              {setupRequired
                ? 'Belum ada akun Admin terdaftar. Buat kredensial Admin pertama untuk mengelola menu, stok, meja QR, dan antrean.'
                : 'Masuk untuk mengelola kategori, produk, stok, meja QR, pesanan, dan antrean dapur.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {setupRequired && (
              <div>
                <label
                  htmlFor="admin-name"
                  className="block text-xs font-semibold text-[#283044] mb-1.5"
                >
                  Nama Lengkap Admin
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Pengelola Ruang Seduh"
                  className="w-full h-11 px-3.5 rounded-xl border border-[#D8CFCB] bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-semibold text-[#283044] mb-1.5"
              >
                Username Admin
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CFCB] bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-[#283044] mb-1.5"
              >
                Kata Sandi
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={setupRequired ? 'Minimal 6 karakter' : 'Masukkan kata sandi'}
                className="w-full h-11 px-3.5 rounded-xl border border-[#D8CFCB] bg-white text-sm text-[#283044] focus:outline-none focus:ring-2 focus:ring-[#698F3F]"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-[#F3B7B2] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-5 rounded-xl bg-[#698F3F] hover:bg-[#567633] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading
                ? 'Memproses...'
                : setupRequired
                  ? 'Simpan & Masuk ke Panel Admin'
                  : 'Masuk ke Panel Admin'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
