import { ArrowRight } from 'lucide-react';

interface AboutSectionProps {
  onExploreMenu: () => void;
}

export function AboutSection({ onExploreMenu }: AboutSectionProps) {
  return (
    <section className="py-5 sm:py-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        <div className="bg-white rounded-3xl border border-[#D8CFCB] shadow-[0_8px_30px_rgba(40,48,68,0.05)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center order-2 lg:order-1">
            <p className="text-xs font-semibold text-[#698F3F] mb-2">Tentang Ruang Seduh</p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#283044] tracking-tight text-balance mb-4">
              Tempat nyaman buat ngopi, ngobrol, dan rehat sejenak.
            </h1>
            <p className="text-sm sm:text-base text-[#556073] leading-relaxed mb-3">
              Di Ruang Seduh, setiap cangkir kopi, minuman non-kopi, camilan hangat, dan dessert
              dibuat segar begitu pesananmu masuk. Kami ingin kamu bisa menikmati waktu santai
              tanpa repot antre panjang di kasir.
            </p>
            <p className="text-sm sm:text-base text-[#556073] leading-relaxed mb-6">
              Cukup scan QR Code di meja, pilih menu favoritmu, lalu tunggu pesanan diantar atau
              disiapkan sesuai perkiraan waktu yang tertera.
            </p>
            <div>
              <button
                type="button"
                onClick={onExploreMenu}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#698F3F] hover:bg-[#567633] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Lihat Menu</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[380px] bg-[#F5FAF6] order-1 lg:order-2">
            <img
              src="/src/assets/images/hero_ruang_seduh_1797273579955.jpg"
              alt="Minuman segar di meja Ruang Seduh"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5 sm:p-6">
            <p className="text-xs font-semibold text-[#698F3F] mb-1.5">01 · Selalu Segar</p>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#283044] mb-1.5">
              Dibuat Saat Dipesan
            </h2>
            <p className="text-xs sm:text-sm text-[#556073] leading-relaxed">
              Setiap minuman diracik dan makanan disajikan hangat setelah kamu mengirim pesanan.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5 sm:p-6">
            <p className="text-xs font-semibold text-[#698F3F] mb-1.5">02 · Pesan dari Meja</p>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#283044] mb-1.5">
              Praktis Lewat QR
            </h2>
            <p className="text-xs sm:text-sm text-[#556073] leading-relaxed">
              Nomor mejamu langsung terdeteksi otomatis, tinggal pilih menu dan bayar pakai QRIS
              simulasi atau tunai.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#D8CFCB] p-5 sm:p-6">
            <p className="text-xs font-semibold text-[#698F3F] mb-1.5">03 · Perkiraan Jelas</p>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#283044] mb-1.5">
              Estimasi Waktu Transparan
            </h2>
            <p className="text-xs sm:text-sm text-[#556073] leading-relaxed">
              Setelah checkout, kamu langsung melihat nomor pesanan dan perkiraan waktu penyajian.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
