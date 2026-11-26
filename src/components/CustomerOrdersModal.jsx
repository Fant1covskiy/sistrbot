import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, AlertCircle, UploadCloud, FileText, ChevronLeft, RefreshCw, MapPin, Phone } from 'lucide-react';
import { api } from '../services/api';

export default function CustomerOrdersModal({ onClose, telegram, onOpenOrder }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingOrderId, setUploadingOrderId] = useState(null);
  const [settings, setSettings] = useState({});

  useEffect(() => {
    loadOrders();
    api.getSettings().then(res => setSettings(res.settings || {})).catch(() => {});
    if (telegram) {
      telegram.showBackButton(onClose);
    }
    return () => {
      if (telegram) {
        telegram.hideBackButton();
      }
    };
  }, [telegram]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getUserOrders(telegram?.initData);
      setOrders(res.orders || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadReceipt = async (orderId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingOrderId(orderId);
    try {
      await api.uploadReceipt(orderId, file);
      telegram?.haptics?.success();
      loadOrders();
    } catch (err) {
      alert('Ошибка при загрузке чека: ' + err.message);
    } finally {
      setUploadingOrderId(null);
    }
  };

  const getStatusInfo = (status) => {
    switch (status) {
      case 'waiting_payment':
        return {
          title: 'Ожидает оплаты (бронь 25 мин)',
          color: 'bg-amber-100 text-amber-900 border-amber-200',
          icon: <Clock size={14} className="text-amber-600 mr-1" />,
          desc: 'Пожалуйста, прикрепите чек перевода Kaspi ниже'
        };
      case 'checking':
        return {
          title: 'Чек отправлен / На проверке',
          color: 'bg-blue-100 text-blue-900 border-blue-200',
          icon: <RefreshCw size={14} className="text-blue-600 mr-1 animate-spin" />,
          desc: 'Менеджер проверяет чек. Ожидайте подтверждения!'
        };
      case 'paid':
        return {
          title: 'Подтвержден / Передан в доставку! 🚀',
          color: 'bg-green-100 text-green-900 border-green-200',
          icon: <CheckCircle2 size={14} className="text-green-600 mr-1" />,
          desc: 'Оплата подтверждена. Заказ собирается и будет доставлен!'
        };
      case 'cancelled':
        return {
          title: 'Заказ отменен',
          color: 'bg-gray-100 text-gray-700 border-gray-200',
          icon: <AlertCircle size={14} className="text-gray-500 mr-1" />,
          desc: 'Время бронирования истекло или заказ отменен'
        };
      default:
        return { title: status, color: 'bg-gray-100 text-gray-800', desc: '' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F7F6F2] overflow-y-auto no-scrollbar p-4 max-w-md mx-auto animate-fadeIn flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between py-3 border-b border-[#ECEAE4] mb-4">
        <button
          onClick={onClose}
          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 text-[#222220]"
        >
          <ChevronLeft size={22} />
        </button>
        <h2 className="text-[17px] font-bold text-[#1A1A1A] uppercase tracking-wide font-sans">
          Мои заказы
        </h2>
        <button
          onClick={loadOrders}
          className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-[#EBE8DF] active:scale-95 text-[#222220]"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {loading ? (
        <div className="py-20 text-center text-[#8E8B82]">Загрузка ваших заказов...</div>
      ) : orders.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
          <div className="w-16 h-16 bg-[#ECEAE4] rounded-full flex items-center justify-center mb-3 text-[#8E8B82]">
            <FileText size={28} />
          </div>
          <h3 className="font-bold text-[16px] text-[#1A1A1A] mb-1">У вас пока нет заказов</h3>
          <p className="text-[13px] text-[#7A7770] mb-6">Оформите заказ на витрине, и он появится здесь со статусом доставки</p>
          <button
            onClick={onClose}
            className="px-6 py-3 bg-[#222220] text-white rounded-xl font-semibold text-[14px]"
          >
            В каталог
          </button>
        </div>
      ) : (
        <div className="space-y-4 pb-12">
          {orders.map((ord) => {
            const statusInfo = getStatusInfo(ord.status);

            return (
              <div key={ord.id} className="bg-white rounded-2xl p-4 border border-[#ECEAE4] shadow-xs space-y-3">
                {/* Order Top Bar */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[15px] font-bold text-[#1A1A1A]">#{ord.id}</span>
                    <span className="text-[12px] text-[#8E8B82] block">
                      {new Date(ord.created_at).toLocaleDateString('ru-RU')} • {new Date(ord.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <span className="text-[16px] font-extrabold text-[#1A1A1A]">
                    {ord.total_amount?.toLocaleString('ru-RU')} ₸
                  </span>
                </div>

                {/* Status Badge */}
                <div className={`p-2.5 rounded-xl border flex items-center ${statusInfo.color}`}>
                  {statusInfo.icon}
                  <div className="flex-1 ml-1">
                    <p className="text-[12px] font-bold leading-tight">{statusInfo.title}</p>
                    {statusInfo.desc && <p className="text-[11px] opacity-80 mt-0.5">{statusInfo.desc}</p>}
                  </div>
                </div>

                {/* Items */}
                <div className="space-y-1.5 py-1 border-t border-b border-[#F2EFE9] text-[13px] text-[#5C5952]">
                  {ord.items?.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center">
                      <span className="font-medium text-[#222220]">
                        {it.title} {it.variant_name ? `(${it.variant_name})` : ''} × {it.quantity}
                      </span>
                      <span>{(it.price * it.quantity).toLocaleString('ru-RU')} ₸</span>
                    </div>
                  ))}
                </div>

                {/* Delivery details */}
                <div className="text-[12px] text-[#7A7770] flex items-center justify-between">
                  <span>Доставка: {ord.delivery_type === 'courier' ? 'Курьером' : 'Самовывоз'}</span>
                  {ord.address && <span className="truncate max-w-[180px]">{ord.address}</span>}
                </div>

                {/* Kaspi Requisites if Waiting Payment */}
                {ord.status === 'waiting_payment' && (
                  <div className="bg-[#F7F6F2] p-3 rounded-xl border border-[#ECEAE4] space-y-1 text-[12px]">
                    <p className="font-semibold text-[#1A1A1A]">Реквизиты для перевода:</p>
                    <p className="text-[#383632]">
                      📱 Kaspi: <strong>{settings.kaspi_phone || '+7 (701) 555-44-33'}</strong> ({settings.kaspi_name || 'Алия Б.'})
                    </p>
                    <p className="text-[#7A7770] text-[11px]">
                      Укажите номер заказа: <strong>{ord.id}</strong>
                    </p>
                  </div>
                )}

                {/* In-App Receipt Upload Action */}
                {ord.status === 'waiting_payment' && (
                  <label className="block w-full text-center py-2.5 px-4 bg-[#222220] hover:bg-[#333330] text-white rounded-xl text-[13px] font-semibold cursor-pointer active:scale-95 transition-all">
                    <span>{uploadingOrderId === ord.id ? 'Загрузка...' : '📎 Прикрепить чек об оплате (фото или PDF)'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      disabled={uploadingOrderId === ord.id}
                      onChange={(e) => handleUploadReceipt(ord.id, e)}
                      className="hidden"
                    />
                  </label>
                )}

                {/* If Receipt Already Uploaded */}
                {ord.receipt_url && (
                  <div className="bg-blue-50 border border-blue-200 p-2.5 rounded-xl flex items-center justify-between text-[12px] text-blue-900">
                    <div className="flex items-center space-x-2">
                      <FileText size={16} className="text-blue-600" />
                      <span className="font-medium truncate max-w-[160px]">{ord.receipt_name || 'Чек оплаты'}</span>
                    </div>
                    {ord.status === 'checking' && (
                      <label className="text-[11px] font-semibold text-blue-700 bg-white px-2 py-1 rounded border border-blue-200 cursor-pointer">
                        Заменить
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={(e) => handleUploadReceipt(ord.id, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
