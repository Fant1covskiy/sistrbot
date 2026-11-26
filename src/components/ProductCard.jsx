import React from 'react';
import { Plus, Minus } from 'lucide-react';

export default function ProductCard({
  product,
  cartQuantity = 0,
  onAddToCart,
  onUpdateQuantity,
  onOpenDetails,
  onHaptic
}) {
  const isOutOfStock = product.stock <= 0;

  const handleCardClick = () => {
    onOpenDetails(product);
  };

  const handleAddClick = (e) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    if (product.has_variants) {
      onOpenDetails(product);
    } else {
      if (onHaptic) onHaptic('light');
      onAddToCart(product);
    }
  };

  const handleMinus = (e) => {
    e.stopPropagation();
    if (onHaptic) onHaptic('light');
    onUpdateQuantity(product, cartQuantity - 1);
  };

  const handlePlus = (e) => {
    e.stopPropagation();
    if (cartQuantity >= product.stock) return;
    if (onHaptic) onHaptic('light');
    onUpdateQuantity(product, cartQuantity + 1);
  };

  return (
    <div
      onClick={handleCardClick}
      className="bg-white rounded-2xl p-2.5 border border-[#ECEAE4] flex flex-col justify-between shadow-[0_2px_8px_rgba(0,0,0,0.02)] active:scale-[0.99] transition-all cursor-pointer relative"
    >
      {/* Top Image Container */}
      <div className="relative w-full aspect-square bg-[#F7F6F2] rounded-xl overflow-hidden mb-2.5 flex items-center justify-center">
        <img
          src={product.image_url}
          alt={product.name}
          className={`w-full h-full object-contain p-2 transition-all duration-300 ${
            isOutOfStock ? 'opacity-40 grayscale blur-[1px]' : 'hover:scale-105'
          }`}
          loading="lazy"
        />

        {/* Badge in top-right */}
        {product.badge && !isOutOfStock && (
          <span className="absolute top-2 right-2 bg-[#EFECE5]/90 backdrop-blur-sm text-[#383632] text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider">
            {product.badge}
          </span>
        )}

        {/* Out of Stock Overlay */}
        {isOutOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/40">
            <span className="text-[#8A867E] text-[12px] font-semibold tracking-wider uppercase text-center px-2">
              НЕТ В НАЛИЧИИ
            </span>
          </div>
        )}
      </div>

      {/* Info Section */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-[13px] font-bold text-[#1F1E1C] tracking-tight leading-snug line-clamp-2 uppercase font-sans">
            {product.name}
          </h3>
          <p className="text-[12px] text-[#807D77] mt-0.5 mb-1.5 font-medium">
            {product.volume_weight || '50 ml'}
          </p>
        </div>

        <div className="flex items-baseline justify-between mb-2.5">
          <div className="flex items-baseline space-x-1.5">
            <span
              className={`text-[14px] font-bold ${
                isOutOfStock ? 'text-[#A3A09A]' : 'text-[#1F1E1C]'
              }`}
            >
              {product.price.toLocaleString('ru-RU')} ₸
            </span>
            {product.old_price && !isOutOfStock && (
              <span className="text-[11px] text-[#A8A49C] line-through font-normal">
                {product.old_price.toLocaleString('ru-RU')} ₸
              </span>
            )}
          </div>
        </div>

        {/* Bottom Button / Stepper */}
        {isOutOfStock ? (
          <div className="flex items-center space-x-1.5">
            <button
              disabled
              className="flex-1 py-2 bg-[#D1CECA]/60 text-[#8C8880] text-[12px] font-medium rounded-xl cursor-not-allowed"
            >
              + В корзину
            </button>
            <button
              disabled
              className="w-8 h-8 flex items-center justify-center bg-[#D1CECA]/60 text-[#8C8880] rounded-xl cursor-not-allowed"
            >
              <Plus size={14} />
            </button>
          </div>
        ) : product.has_variants ? (
          <button
            onClick={handleAddClick}
            className="w-full py-2 bg-[#222220] hover:bg-[#333330] text-white text-[12px] font-medium rounded-xl active:scale-95 transition-all text-center"
          >
            Выбрать оттенок
          </button>
        ) : cartQuantity > 0 ? (
          /* Stepper: [ - ]  quantity  [ + ] */
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between bg-[#F2EFE9] rounded-xl p-0.5 border border-[#E5E2DA]"
          >
            <button
              onClick={handleMinus}
              className="w-8 h-7 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90 transition-all"
            >
              <Minus size={13} strokeWidth={2.4} />
            </button>

            <span className="text-[13px] font-semibold text-[#1F1E1C] px-2">
              {cartQuantity}
            </span>

            <button
              onClick={handlePlus}
              disabled={cartQuantity >= product.stock}
              className={`w-8 h-7 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90 transition-all ${
                cartQuantity >= product.stock ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              <Plus size={13} strokeWidth={2.4} />
            </button>
          </div>
        ) : (
          /* Initial "+ В корзину" button with side '+' box matching Screenshot 1 */
          <div className="flex items-center space-x-1.5">
            <button
              onClick={handleAddClick}
              className="flex-1 py-2 bg-[#222220] hover:bg-[#333330] text-white text-[12px] font-medium rounded-xl active:scale-95 transition-all"
            >
              + В корзину
            </button>
            <button
              onClick={handleAddClick}
              className="w-8 h-8 flex items-center justify-center bg-[#F2EFE9] hover:bg-[#E7E4DC] text-[#222220] rounded-xl active:scale-90 transition-all"
            >
              <Plus size={15} strokeWidth={2} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
