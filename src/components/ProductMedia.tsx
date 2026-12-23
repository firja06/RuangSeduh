import { useState } from 'react';
import type { Product } from '../shared/types';

interface ProductMediaProps {
  product: Pick<Product, 'id' | 'name' | 'image_url' | 'category_id'>;
  categoryName?: string;
  className?: string;
}

function getProductIllustration(productId: string, categoryId: string, categoryName?: string) {
  const nameLower = (categoryName || '').toLowerCase();
  const isFood = categoryId === 'cat-food' || nameLower.includes('food');
  const isDessert = categoryId === 'cat-dessert' || nameLower.includes('dessert');
  const isNonCoffee = categoryId === 'cat-non-coffee' || nameLower.includes('non-coffee');

  // Distinct minimalist cafe illustrations for items awaiting studio photography
  if (productId === 'prod-espresso') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <ellipse cx="100" cy="144" rx="52" ry="12" fill="#DCE8DF" />
        <path d="M68 82h60v36a30 30 0 0 1-60 0V82Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.5" />
        <path d="M128 91h10a10 10 0 0 1 0 20h-10" fill="none" stroke="#283044" strokeWidth="2.5" strokeLinecap="round" />
        <ellipse cx="98" cy="84" rx="26" ry="7" fill="#5A3E2B" />
        <ellipse cx="98" cy="84" rx="18" ry="3.5" fill="#DC9E82" opacity="0.7" />
        <path d="M60 138h78" stroke="#283044" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M88 58c0-6 5-7 5-13M104 54c0-6 5-7 5-13" stroke="#698F3F" strokeWidth="2" strokeLinecap="round" fill="none" />
      </svg>
    );
  }

  if (
    productId === 'prod-butterscotch' ||
    productId === 'prod-salted-caramel' ||
    productId === 'prod-hazelnut-latte' ||
    productId === 'prod-vanilla-latte' ||
    productId === 'prod-caramel-latte'
  ) {
    const swirlColor =
      productId === 'prod-butterscotch'
        ? '#DC9E82'
        : productId === 'prod-salted-caramel'
          ? '#C88D6D'
          : productId === 'prod-hazelnut-latte'
            ? '#BFA89E'
            : productId === 'prod-vanilla-latte'
              ? '#D8CFCB'
              : '#CFA07E';
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <path d="M69 52h62l-7 96a10 10 0 0 1-10 9H86a10 10 0 0 1-10-9l-7-96Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M72 86h56l-5 59a7 7 0 0 1-7 6H84a7 7 0 0 1-7-6l-5-59Z" fill={swirlColor} opacity="0.58" />
        <path d="M72 86c10 12 24 4 36 14s14 14 20 8" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
        <rect x="81" y="69" width="14" height="14" rx="3" transform="rotate(-10 81 69)" fill="#FFFFFF" stroke="#698F3F" strokeWidth="1.5" />
        <rect x="103" y="73" width="13" height="13" rx="3" transform="rotate(14 103 73)" fill="#FFFFFF" stroke="#698F3F" strokeWidth="1.5" />
        <path d="M118 32l-10 90" stroke="#698F3F" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (productId === 'prod-red-velvet') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <path d="M70 54h60l-7 92a10 10 0 0 1-10 9H87a10 10 0 0 1-10-9l-7-92Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M73 84h54l-5 60a7 7 0 0 1-7 6H85a7 7 0 0 1-7-6l-5-60Z" fill="#C46A68" opacity="0.52" />
        <path d="M74 78h52" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
        <path d="M84 69h13v12H84Z" transform="rotate(-10 90 75)" fill="#FFFFFF" stroke="#BFA89E" strokeWidth="1.4" />
        <path d="M116 32l-10 90" stroke="#283044" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (productId === 'prod-lychee-tea') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <path d="M70 52h60l-7 94a10 10 0 0 1-10 9H87a10 10 0 0 1-10-9l-7-94Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M73 82h54l-5 62a7 7 0 0 1-7 6H85a7 7 0 0 1-7-6l-5-62Z" fill="#DC9E82" opacity="0.32" />
        <circle cx="91" cy="116" r="10" fill="#FFFFFF" stroke="#BFA89E" strokeWidth="1.6" />
        <circle cx="110" cy="102" r="9" fill="#FFFFFF" stroke="#BFA89E" strokeWidth="1.6" />
        <path d="M98 76c6-12 16-14 22-8-6 10-14 14-22 8Z" fill="#698F3F" opacity="0.85" />
      </svg>
    );
  }

  if (productId === 'prod-calamari-rings') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <ellipse cx="100" cy="126" rx="64" ry="21" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <circle cx="82" cy="108" r="16" fill="none" stroke="#DC9E82" strokeWidth="8" />
        <circle cx="108" cy="100" r="16" fill="none" stroke="#D39273" strokeWidth="8" />
        <circle cx="104" cy="118" r="14" fill="none" stroke="#DC9E82" strokeWidth="7" />
        <circle cx="128" cy="116" r="9" fill="#F5FAF6" stroke="#283044" strokeWidth="1.8" />
      </svg>
    );
  }

  if (productId === 'prod-nachos') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <ellipse cx="100" cy="128" rx="64" ry="21" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <polygon points="62,120 88,78 110,120" fill="#E2B06E" stroke="#283044" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="88,122 114,76 138,122" fill="#DC9E82" stroke="#283044" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="78,126 104,92 126,126" fill="#E9C284" stroke="#283044" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="102" cy="104" r="5" fill="#698F3F" />
        <circle cx="116" cy="112" r="4" fill="#C46A68" />
      </svg>
    );
  }

  if (productId === 'prod-waffle') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <ellipse cx="100" cy="130" rx="62" ry="18" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <rect x="64" y="76" width="72" height="54" rx="12" fill="#DC9E82" opacity="0.72" stroke="#283044" strokeWidth="2.4" />
        <path d="M88 76v54M112 76v54M64 94h72M64 112h72" stroke="#FFFFFF" strokeWidth="2.2" opacity="0.9" />
        <circle cx="100" cy="74" r="8" fill="#FFFFFF" stroke="#BFA89E" strokeWidth="1.5" />
      </svg>
    );
  }

  if (productId === 'prod-cheesecake') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="64" fill="#E6F0E9" />
        <ellipse cx="100" cy="132" rx="62" ry="18" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M62 122l44-42 32 42H62Z" fill="#FFFDF8" stroke="#283044" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M62 122h76v8H62Z" fill="#BFA89E" stroke="#283044" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="106" cy="74" r="7" fill="#C46A68" />
        <path d="M106 67l5-5" stroke="#698F3F" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (isFood) {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="62" fill="#E6F0E9" />
        <ellipse cx="100" cy="122" rx="64" ry="22" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <rect x="64" y="96" width="8" height="28" rx="3" transform="rotate(-14 68 110)" fill="#E2B06E" stroke="#283044" strokeWidth="1.6" />
        <rect x="76" y="92" width="8" height="30" rx="3" transform="rotate(6 80 107)" fill="#DC9E82" stroke="#283044" strokeWidth="1.6" />
        <circle cx="108" cy="108" r="14" fill="none" stroke="#DC9E82" strokeWidth="6" />
        <rect x="118" y="98" width="22" height="18" rx="6" fill="#C88D6D" stroke="#283044" strokeWidth="1.8" />
      </svg>
    );
  }

  if (isDessert) {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="62" fill="#E6F0E9" />
        <ellipse cx="100" cy="130" rx="60" ry="19" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M64 122l36-46 36 46H64Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" strokeLinejoin="round" />
        <circle cx="100" cy="69" r="7" fill="#DC9E82" stroke="#283044" strokeWidth="1.5" />
      </svg>
    );
  }

  if (isNonCoffee) {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <rect width="200" height="200" fill="#F3F7F4" />
        <circle cx="100" cy="100" r="62" fill="#E6F0E9" />
        <path d="M70 54h60l-6 90a10 10 0 0 1-10 9H86a10 10 0 0 1-10-9l-6-90Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
        <path d="M74 90h52l-5 52a6 6 0 0 1-6 5H85a6 6 0 0 1-6-5l-5-52Z" fill="#698F3F" opacity="0.28" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
      <rect width="200" height="200" fill="#F3F7F4" />
      <circle cx="100" cy="100" r="62" fill="#E6F0E9" />
      <path d="M62 66h68v46a34 34 0 0 1-68 0V66Z" fill="#FFFFFF" stroke="#283044" strokeWidth="2.4" />
      <path d="M130 76h12a12 12 0 0 1 0 24h-12" fill="none" stroke="#283044" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M52 150h88" stroke="#283044" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M70 84h52v18a26 26 0 0 1-52 0V84Z" fill="#BFA89E" opacity="0.35" />
    </svg>
  );
}

export function ProductMedia({ product, categoryName, className = '' }: ProductMediaProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(product.image_url) && !failed;

  return (
    <div className={`relative overflow-hidden bg-[#F5FAF6] ${className}`}>
      {showImage ? (
        <img
          src={product.image_url}
          alt={product.name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          {getProductIllustration(product.id, product.category_id, categoryName)}
        </div>
      )}
    </div>
  );
}
