import { Coffee, Home, ReceiptText, ShoppingBag } from 'lucide-react';
import type { CustomerSection } from './CustomerHeader';

interface CustomerBottomNavProps {
  activeSection: CustomerSection;
  cartCount: number;
  hasOrderConfirmation: boolean;
  onNavigate: (section: CustomerSection) => void;
}

export function CustomerBottomNav({
  activeSection,
  cartCount,
  hasOrderConfirmation,
  onNavigate,
}: CustomerBottomNavProps) {
  const tabs: Array<{
    id: 'home' | 'menu' | 'cart' | 'orders';
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'home', label: 'Beranda', icon: Home },
    { id: 'menu', label: 'Menu', icon: Coffee },
    { id: 'cart', label: 'Keranjang', icon: ShoppingBag },
    { id: 'orders', label: 'Pesanan', icon: ReceiptText },
  ];

  return (
    <nav
      aria-label="Navigasi bawah pelanggan"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D8CFCB] shadow-[0_-6px_24px_rgba(40,48,68,0.08)] pb-safe"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-[#283044]' : 'text-[#556073] hover:text-[#283044]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-9 h-1 rounded-b-full bg-[#698F3F]"
                />
              )}

              <span
                className={`relative inline-flex items-center justify-center w-9 h-7 rounded-lg transition-colors ${
                  isActive ? 'bg-[#EBF5EE] text-[#698F3F]' : ''
                }`}
              >
                <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.3 : 1.9} />
                {tab.id === 'cart' && cartCount > 0 && (
                  <span className="absolute -top-1 -right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#698F3F] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {cartCount}
                  </span>
                )}
                {tab.id === 'orders' && hasOrderConfirmation && (
                  <span
                    aria-label="Ada konfirmasi pesanan"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#DC9E82]"
                  />
                )}
              </span>

              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-bold text-[#283044]' : 'font-medium text-[#556073]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
