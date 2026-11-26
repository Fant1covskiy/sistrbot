import React, { useState, useEffect } from 'react';
import { CheckCircle2, Clock, UploadCloud, Copy, Check, FileText, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

export default function OrderSuccessModal({ order, onClose, onOpenOrders, telegram, settings = {} }) {
  const [copied, setCopied] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(Boolean(order?.receipt_url));
  const [timeLeft, setTimeLeft] = useState(25 * 60);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const kaspiPhone = settings.kaspi_phone || '+7 (701) 555-44-33';
  const kaspiName = settings.kaspi_name || 'Алия Б.';

  const copyRequisites = () => {
    navigator.clipboard.writeText(kaspiPhone.replace(/[^\d+]/g, ''));
    setCopied(true);
    telegram?.haptics?.selection();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUploadReceipt = async (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setIsUploading(true);
    try {
      await api.uploadReceipt(order.id, selectedFile);
      setReceiptUploaded(true);
      telegram?.haptics?.success();
    } catch (err) {
      alert('Ошибка загрузки чека: ' + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-[#F7F6F2] rounded-3xl max-w-sm w-full p-5 max-h-[92vh] overflow-y-auto no-scrollbar shadow-2xl relative">
        {/* Header */}
        <div className="text-center mb-3">
          <div className="w-14 h-14 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-2 shadow-xs">
            <CheckCircle2 size={32} />
          </div>
          <h2 className="text-[19px] font-bold text-[#1A1A1A] font-sans">
            Заказ #{order.id} оформлен!
          </h2>
          <p className="text-[13px] text-[#7A7770] mt-0.5">
            Товары успешно забронированы на складе
          </p>
        </div>

        {/* 25-minute reservation timer */}
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 mb-3 flex items-center justify-between text-amber-900">
          <div className="flex items-center space-x-1.5">
            <Clock size={16} className="text-amber-600 flex-shrink-0" />
            <span className="text-[12px] font-semibold">Бронь на складе:</span>
          </div>
          <span className="text-[13px] font-bold font-mono bg-white px-2 py-0.5 rounded-lg border border-amber-200 text-amber-700">
            {formatTimer(timeLeft)}
          </span>
        </div>

        {/* Amount & Kaspi Requisites */}
        <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] mb-3 space-y-3 shadow-xs">
          <div className="flex justify-between items-baseline">
            <span className="text-[13px] text-[#7A7770]">К оплате:</span>
            <span className="text-[20px] font-extrabold text-[#1A1A1A]">
              {order.total_amount?.toLocaleString('ru-RU')} ₸
            </span>
          </div>

          <div className="border-t border-[#ECEAE4] pt-2.5 space-y-2">
            <span className="text-[12px] font-semibold text-[#1A1A1A] block">
              Реквизиты для перевода ({settings.kaspi_bank || 'Kaspi Gold'}):
            </span>

            <div className="flex items-center justify-between bg-[#F7F6F2] p-2.5 rounded-xl border border-[#ECEAE4]">
              <div>
                <p className="text-[14px] font-bold text-[#1A1A1A] font-mono">{kaspiPhone}</p>
                <p className="text-[11px] text-[#7A7770]">{kaspiName}</p>
              </div>

              <button
                onClick={copyRequisites}
                className="flex items-center space-x-1 bg-white px-2.5 py-1.5 rounded-lg border border-[#ECEAE4] text-[11px] font-semibold text-[#222220] active:scale-95 transition-all shadow-xs"
              >
                {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
                <span>{copied ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </div>

            <p className="text-[11px] text-[#8A867E]">
              В комментарии к переводу укажите: <strong className="text-black">{order.id}</strong>
            </p>
          </div>
        </div>

        {/* IN-APP RECEIPT UPLOAD (No Bot Chat Needed!) */}
        <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] mb-3 space-y-2.5 shadow-xs">
          <h3 className="text-[13px] font-bold text-[#1A1A1A]">
            Прикрепить чек об оплате прямо здесь
          </h3>
          <p className="text-[11px] text-[#7A7770]">
            Загрузите скриншот перевода или PDF-квитанцию для быстрой проверки менеджером:
          </p>

          {receiptUploaded ? (
            <div className="bg-green-50 border border-green-200 p-3 rounded-xl flex items-center space-x-2.5 text-green-800 text-[12px]">
              <CheckCircle2 size={20} className="text-green-600 flex-shrink-0" />
              <div>
                <p className="font-bold">Чек успешно прикреплен!</p>
                <p className="text-[11px] text-green-700">Статус обновлен: "На проверке". Менеджер сверяет перевод.</p>
              </div>
            </div>
          ) : (
            <label className="block w-full border-2 border-dashed border-[#D1CECA] hover:border-[#222220] rounded-xl p-3.5 text-center cursor-pointer transition-all bg-[#F9F8F5]">
              <UploadCloud size={24} className="mx-auto text-[#8A867E] mb-1" />
              <span className="text-[12px] font-semibold text-[#1A1A1A] block">
                {isUploading ? 'Загрузка...' : 'Выбрать скриншот или PDF чека'}
              </span>
              <span className="text-[10px] text-[#8A867E]">JPG, PNG, PDF до 15 МБ</span>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={handleUploadReceipt}
                disabled={isUploading}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          {onOpenOrders && (
            <button
              onClick={() => {
                onClose();
                onOpenOrders();
              }}
              className="w-full py-3 bg-[#222220] hover:bg-[#333330] text-white rounded-2xl font-bold text-[14px] shadow-sm transition-all active:scale-[0.98] flex items-center justify-center space-x-1.5"
            >
              <span>Следить за статусом заказа</span>
              <ArrowRight size={16} />
            </button>
          )}

          <button
            onClick={onClose}
            className="w-full py-2.5 text-[#5C5952] hover:text-[#1A1A1A] text-[13px] font-semibold text-center block"
          >
            Вернуться в каталог
          </button>
        </div>
      </div>
    </div>
  );
}
