import { Lock, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';

export type CustomerSection = 'home' | 'menu' | 'cart' | 'orders' | 'about';

interface CustomerHeaderProps {
  activeSection: CustomerSection;
  onNavigate: (section: CustomerSection) => void;
  onOpenSearch: () => void;
  onOpenAdmin: () => void;
  cartCount: number;
}

export function CustomerHeader({
  activeSection,
  onNavigate,
  onOpenSearch,
  onOpenAdmin,
  cartCount,
}: CustomerHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: Array<{ id: CustomerSection; label: string }> = [
    { id: 'home', label: 'Beranda' },
    { id: 'menu', label: 'Menu' },
    { id: 'orders', label: 'Pesanan' },
    { id: 'about', label: 'Tentang Kami' },
  ];

  const handleSelect = (id: CustomerSection) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
      <header className="sticky top-0 z-40 bg-[#354E20]/95 backdrop-blur-md text-white border-b border-[#698F3F]/35 shadow-[0_2px_12px_rgba(40,48,68,0.10)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 lg:gap-8">
          {/* Logo & Brand Name */}
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white rounded-lg cursor-pointer"
          >
            <span className="w-8 h-8 rounded-xl bg-[#EBF5EE] flex items-center justify-center shrink-0 shadow-xs">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 9h11v5a5.5 5.5 0 0 1-11 0V9Z"
                  stroke="#354E20"
                  strokeWidth="2.1"
                  strokeLinejoin="round"
                />
                <path
                  d="M16 10.5h2a2 2 0 0 1 0 4h-2"
                  stroke="#354E20"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <path d="M4 19h14" stroke="#698F3F" strokeWidth="2.1" strokeLinecap="round" />
              </svg>
            </span>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              Ruang Seduh
            </span>
          </button>

          {/* Desktop Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-8" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-white font-semibold border-[#EBF5EE]'
                      : 'text-[#EBF5EE]/80 border-transparent hover:text-white hover:border-[#EBF5EE]/45'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions: Search + Cart + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSearch();
              }}
              aria-label="Cari menu"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/12 hover:bg-white/22 text-[#EBF5EE] border border-white/15 transition-colors cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => handleSelect('cart')}
              aria-label={`Buka keranjang (${cartCount} item)`}
              className="relative inline-flex items-center gap-2 min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white border border-white/20 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Keranjang</span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#EBF5EE] text-[#283044] text-[11px] font-bold tabular-nums">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              aria-label="Login Admin"
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 text-[#EBF5EE] border border-white/15 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Login Admin</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/12 hover:bg-white/22 text-[#EBF5EE] border border-white/15 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <nav
            className="lg:hidden border-t border-white/15 bg-[#354E20] px-4 py-3 flex flex-col gap-1"
            aria-label="Menu navigasi cepat"
          >
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#698F3F] text-white font-semibold'
                      : 'text-[#EBF5EE]/85 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <div className="border-t border-white/15 mt-1 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="w-full flex items-center gap-2 text-left px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#EBF5EE]/90 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" />
                <span>Login Admin</span>
              </button>
            </div>
          </nav>
        )}
      </header>
  );
}
