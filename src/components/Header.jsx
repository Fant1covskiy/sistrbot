import React, { useState, useRef } from 'react';
import { Search, Settings, X, ShoppingBag, Package } from 'lucide-react';

export default function Header({
  title = "MINIMAL BEAUTY",
  isAdmin = false,
  adminMode = false,
  onToggleAdminMode,
  onAdminClick,
  onCartClick,
  onOrdersClick,
  cartCount = 0,
  onSearchChange,
  showBack = false,
  onBackClick,
  onSecretAdminTrigger
}) {
  const [isSearching, setIsSearching] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  // 5 quick taps for secret admin access
  const tapCountRef = useRef(0);
  const lastTapTimeRef = useRef(0);

  const handleTitleClick = () => {
    const now = Date.now();
    if (now - lastTapTimeRef.current < 600) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
    }
    lastTapTimeRef.current = now;

    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      if (onSecretAdminTrigger) onSecretAdminTrigger();
    }
  };

  const handleSearchChange = (e) => {
    setSearchValue(e.target.value);
    if (onSearchChange) onSearchChange(e.target.value);
  };

  const clearSearch = () => {
    setSearchValue('');
    setIsSearching(false);
    if (onSearchChange) onSearchChange('');
  };

  return (
    <header className="sticky top-0 z-30 bg-[#F7F6F2]/95 backdrop-blur-md px-3.5 py-2.5 transition-all border-b border-[#ECEAE4]/50">
      <div className="flex items-center justify-between max-w-md mx-auto relative">
        {isSearching ? (
          <div className="flex items-center w-full bg-white rounded-full px-3 py-1.5 border border-[#E8E5DD] shadow-sm animate-fadeIn">
            <Search size={18} className="text-[#8E8B82] mr-2 flex-shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchValue}
              onChange={handleSearchChange}
              placeholder="Поиск по косметике..."
              className="w-full bg-transparent text-[15px] outline-none placeholder-[#A09D96]"
            />
            <button onClick={clearSearch} className="p-1 text-[#8E8B82] hover:text-black">
              <X size={18} />
            </button>
          </div>
        ) : (
          <>
            {/* Left Action: Back or Search */}
            <div className="flex items-center space-x-1">
              {showBack ? (
                <button
                  onClick={onBackClick}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 transition-all text-[#222220]"
                  title="Назад"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 18l-6-6 6-6"/>
                  </svg>
                </button>
              ) : (
                <button
                  onClick={() => setIsSearching(true)}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 transition-all text-[#222220]"
                  title="Поиск"
                >
                  <Search size={20} strokeWidth={2.2} />
                </button>
              )}

              {/* Orders status tracker icon */}
              {!showBack && onOrdersClick && (
                <button
                  onClick={onOrdersClick}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 transition-all text-[#222220] relative"
                  title="Мои заказы"
                >
                  <Package size={20} strokeWidth={2} />
                </button>
              )}
            </div>

            {/* Title (tap 5 times for secret admin) */}
            <div
              onClick={handleTitleClick}
              className="cursor-pointer select-none py-1 px-2"
              title="MINIMAL BEAUTY"
            >
              <h1 className="text-[16px] font-semibold tracking-[0.14em] text-[#1A1A1A] font-sans text-center uppercase">
                {title}
              </h1>
            </div>

            {/* Right Action: Sister Mode Switch / Admin Gear / Always Visible Cart Icon */}
            <div className="flex items-center space-x-1">
              {/* If Sister / Admin: show quick mode switch or gear */}
              {isAdmin && !showBack && (
                <button
                  onClick={onToggleAdminMode}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all active:scale-95 ${
                    adminMode
                      ? 'bg-[#222220] text-white shadow-xs'
                      : 'bg-[#ECE9E1] text-[#4A4742] hover:bg-[#E0DCD4]'
                  }`}
                  title="Переключить режим Клиент / Админ"
                >
                  {adminMode ? 'Админ' : 'Клиент'}
                </button>
              )}

              {isAdmin && showBack && onAdminClick && (
                <button
                  onClick={onAdminClick}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 text-[#222220]"
                  title="Панель администратора"
                >
                  <Settings size={20} />
                </button>
              )}

              {/* Persistent Cart Icon: ALWAYS accessible, even when 0 items */}
              {onCartClick && !showBack && (
                <button
                  onClick={onCartClick}
                  className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 transition-all text-[#222220] relative"
                  title="Корзина"
                >
                  <ShoppingBag size={20} strokeWidth={2} />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-[#222220] text-white text-[10px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                      {cartCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </header>
  );
}
