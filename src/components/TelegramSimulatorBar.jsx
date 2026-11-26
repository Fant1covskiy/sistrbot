import React, { useState } from 'react';
import { ShieldCheck, User, Sparkles, RefreshCw } from 'lucide-react';
import { api } from '../services/api';

export default function TelegramSimulatorBar({
  isAdmin,
  onToggleAdmin,
  onReloadCatalog,
  telegram
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-[#1A1A1A] text-white text-[12px] px-3 py-1.5 border-b border-white/10 sticky top-0 z-50">
      <div className="max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-1.5">
          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="font-medium text-white/90">Telegram Mini App</span>
          <span className="text-white/40">|</span>
          <span className="text-[11px] text-white/70">
            {isAdmin ? '🛡️ Режим: Админ (HMAC verified)' : '👤 Режим: Покупатель'}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={onToggleAdmin}
            className={`px-2 py-0.5 rounded-md font-semibold text-[11px] transition-all ${
              isAdmin
                ? 'bg-amber-500 text-black hover:bg-amber-400'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
            title="Переключить права администратора"
          >
            {isAdmin ? 'Выйти из админки' : 'Войти как админ'}
          </button>

          <button
            onClick={onReloadCatalog}
            className="p-1 text-white/70 hover:text-white transition-all"
            title="Обновить каталог"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
