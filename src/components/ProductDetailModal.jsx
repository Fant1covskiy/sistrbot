import React, { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, X, Check } from 'lucide-react';

export default function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
  telegram
}) {
  if (!product) return null;

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(
    product.variants?.find(v => v.stock > 0) || product.variants?.[0] || null
  );
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(true);
  const [touchStartX, setTouchStartX] = useState(null);

  const gallery = product.gallery && product.gallery.length > 0
    ? product.gallery
    : [product.image_url];

  // Current price and stock based on variant or base product
  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentStock = selectedVariant ? selectedVariant.stock : product.stock;
  const isAvailable = currentStock > 0;

  // Telegram BackButton and MainButton setup
  useEffect(() => {
    if (telegram) {
      telegram.showBackButton(() => {
        onClose();
      });

      const buttonText = isAvailable
        ? `Добавить в корзину • ${currentPrice.toLocaleString('ru-RU')} ₸`
        : 'Нет в наличии';

      telegram.showMainButton(buttonText, handleAddToCart);
    }

    return () => {
      if (telegram) {
        telegram.hideBackButton();
        telegram.hideMainButton();
      }
    };
  }, [telegram, isAvailable, currentPrice, selectedVariant]);

  const handleSelectVariant = (variant) => {
    if (variant.stock <= 0) {
      telegram?.haptics?.error();
      return;
    }
    telegram?.haptics?.selection();
    setSelectedVariant(variant);
  };

  const handleAddToCart = () => {
    if (!isAvailable) return;
    telegram?.haptics?.success();
    onAddToCart(product, selectedVariant);
    onClose();
  };

  // Gallery swipe handling
  const handleTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;

    if (diff > 40 && activeImageIndex < gallery.length - 1) {
      setActiveImageIndex(prev => prev + 1);
    } else if (diff < -40 && activeImageIndex > 0) {
      setActiveImageIndex(prev => prev - 1);
    }
    setTouchStartX(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs transition-opacity duration-300">
      {/* Backdrop click */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Bottom Sheet Container */}
      <div className="relative w-full max-w-md bg-[#F7F6F2] rounded-t-[28px] max-h-[92vh] overflow-y-auto no-scrollbar shadow-sheet animate-slide-up z-10 p-5 pb-8 flex flex-col">
        {/* Top Handle */}
        <div className="w-10 h-1 bg-[#D1CECA] rounded-full mx-auto mb-4" />

        {/* Close Button top-right */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center bg-[#EBE7DF] rounded-full text-[#636058] active:scale-95"
        >
          <X size={18} />
        </button>

        {/* Product Gallery & Header Grid */}
        <div className="grid grid-cols-2 gap-4 items-start mb-4">
          {/* Left Column: Image & Carousel */}
          <div>
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="w-full aspect-square bg-white rounded-2xl p-2 border border-[#ECEAE4] overflow-hidden flex items-center justify-center relative shadow-sm"
            >
              <img
                src={gallery[activeImageIndex] || product.image_url}
                alt={product.name}
                className="w-full h-full object-contain transition-all duration-200"
              />
            </div>

            {/* Dots pagination matching Screenshot 2 */}
            {gallery.length > 1 && (
              <div className="flex items-center justify-center space-x-1.5 mt-2.5">
                {gallery.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      activeImageIndex === idx
                        ? 'w-4 bg-[#636058]'
                        : 'w-1.5 bg-[#D1CECA]'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Title, Volume, Price & Shades */}
          <div className="flex flex-col justify-between h-full pt-1">
            <div>
              <h2 className="text-[17px] font-bold text-[#1A1A1A] uppercase tracking-tight leading-snug font-sans">
                {product.name}
              </h2>
              <p className="text-[13px] text-[#7A7770] font-medium mt-1">
                {product.volume_weight}
              </p>

              <div className="text-[18px] font-bold text-[#1A1A1A] mt-2 mb-3">
                {currentPrice.toLocaleString('ru-RU')} ₸
              </div>
            </div>

            {/* Shades selector matching Screenshot 2 */}
            {product.has_variants && product.variants?.length > 0 && (
              <div className="mt-2">
                <span className="text-[13px] font-semibold text-[#1A1A1A] block mb-2">
                  Shade
                </span>

                <div className="flex items-center space-x-3">
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant?.id === v.id;
                    const isSoldOut = v.stock <= 0;

                    return (
                      <div key={v.id} className="flex flex-col items-center">
                        <button
                          onClick={() => handleSelectVariant(v)}
                          disabled={isSoldOut}
                          className={`relative w-8 h-8 rounded-full transition-all duration-150 flex items-center justify-center ${
                            isSelected
                              ? 'ring-2 ring-[#222220] ring-offset-2 ring-offset-[#F7F6F2] scale-105'
                              : 'opacity-85 hover:opacity-100'
                          } ${isSoldOut ? 'cursor-not-allowed opacity-50' : ''}`}
                          style={{ backgroundColor: v.color_hex || '#C48380' }}
                          title={`${v.name}${isSoldOut ? ' (Нет в наличии)' : ''}`}
                        >
                          {/* Strike-through line if sold out */}
                          {isSoldOut && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="w-[120%] h-[1.5px] bg-[#222220] -rotate-45" />
                            </div>
                          )}
                        </button>
                        <span className={`text-[10px] mt-1 font-medium ${isSelected ? 'text-[#1A1A1A] font-semibold' : 'text-[#7A7770]'}`}>
                          {v.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Collapsible Accordion: Описание & Состав */}
        <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] mt-2 mb-4">
          <button
            onClick={() => setIsDescriptionOpen(!isDescriptionOpen)}
            className="w-full flex items-center justify-between text-left font-semibold text-[14px] text-[#1A1A1A]"
          >
            <span>Описание</span>
            {isDescriptionOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {isDescriptionOpen && (
            <div className="mt-2.5 text-[13px] text-[#5C5952] leading-relaxed space-y-2 border-t border-[#F2EFE9] pt-2.5 animate-fadeIn">
              <p>{product.description}</p>
              {product.ingredients && (
                <div className="mt-2 pt-2 border-t border-[#F2EFE9]">
                  <span className="font-semibold text-[#383630] block mb-0.5">Состав:</span>
                  <p className="text-[12px] text-[#7A7770] font-sans">{product.ingredients}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* In-Sheet Add To Cart Button (also synced with Telegram MainButton) */}
        <div className="pt-2">
          <button
            onClick={handleAddToCart}
            disabled={!isAvailable}
            className={`w-full py-3.5 rounded-2xl text-[15px] font-semibold tracking-wide transition-all duration-200 active:scale-[0.98] ${
              isAvailable
                ? 'bg-[#222220] text-white hover:bg-[#333330] shadow-md'
                : 'bg-[#D1CECA] text-[#7A7770] cursor-not-allowed'
            }`}
          >
            {isAvailable
              ? `Добавить в корзину • ${currentPrice.toLocaleString('ru-RU')} ₸`
              : 'Нет в наличии'}
          </button>
        </div>
      </div>
    </div>
  );
}
