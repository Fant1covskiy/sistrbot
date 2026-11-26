import React, { useState } from 'react';
import { Lock, X, ShieldAlert, Check } from 'lucide-react';
import { api } from '../services/api';

export default function SecretAdminModal({ isOpen, onClose, onSuccess, telegram }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pin) return;
    setLoading(true);
    setError('');

    try {
      const res = await api.adminLogin(pin);
      if (res.success) {
        localStorage.setItem('admin_secret_token', res.token || 'secret_admin_token');
        telegram?.haptics?.success();
        onSuccess();
        onClose();
      }
    } catch (err) {
      telegram?.haptics?.error();
      setError(err.message || 'Неверный секретный код');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-[#F7F6F2] rounded-3xl max-w-xs w-full p-5 shadow-2xl border border-[#ECEAE4] relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-full text-[#8A867E] hover:text-black"
        >
          <X size={18} />
        </button>

        <div className="w-12 h-12 bg-[#222220] text-white rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-sm">
          <Lock size={22} />
        </div>

        <h3 className="text-[17px] font-bold text-center text-[#1A1A1A] font-sans">
          Скрытый вход в админку
        </h3>
        <p className="text-[12px] text-center text-[#7A7770] mt-1 mb-4">
          Введите секретный PIN-код для переключения в режим администратора
        </p>

        {error && (
          <div className="bg-red-50 text-red-600 text-[12px] p-2.5 rounded-xl border border-red-200 mb-3 text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            autoFocus
            maxLength={10}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="ПИН-код (по умолч. 7777)"
            className="w-full bg-white rounded-xl px-3.5 py-3 text-center text-[18px] tracking-[0.2em] font-mono border border-[#DCD8CF] outline-none focus:border-[#222220]"
          />

          <button
            type="submit"
            disabled={loading || !pin}
            className="w-full py-3 bg-[#222220] hover:bg-[#333330] text-white rounded-xl text-[14px] font-semibold transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Проверка...' : 'Войти'}
          </button>
        </form>
      </div>
    </div>
  );
}
