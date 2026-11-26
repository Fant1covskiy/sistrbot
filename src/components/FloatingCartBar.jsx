import React from 'react';

export default function FloatingCartBar({
  totalItems,
  totalPrice,
  onClick,
  onHaptic
}) {
  if (totalItems <= 0) return null;

  const handleClick = () => {
    if (onHaptic) onHaptic('light');
    onClick();
  };

  const getItemsWord = (count) => {
    const lastDigit = count % 10;
    const lastTwo = count % 100;
    if (lastTwo >= 11 && lastTwo <= 19) return 'товаров';
    if (lastDigit === 1) return 'товар';
    if (lastDigit >= 2 && lastDigit <= 4) return 'товара';
    return 'товаров';
  };

  return (
    <div className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none">
      <div className="max-w-md mx-auto pointer-events-auto">
        <button
          onClick={handleClick}
          className="w-full bg-[#222220] hover:bg-[#333330] text-white py-3.5 px-6 rounded-2xl shadow-float flex items-center justify-center font-medium text-[15px] active:scale-[0.98] transition-all duration-200"
        >
          <span>Корзина</span>
          <span className="mx-2 opacity-50">•</span>
          <span>{totalItems} {getItemsWord(totalItems)}</span>
          <span className="mx-2 opacity-50">—</span>
          <span className="font-semibold">{totalPrice.toLocaleString('ru-RU')} ₸</span>
        </button>
      </div>
    </div>
  );
}
