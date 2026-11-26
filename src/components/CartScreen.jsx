import React, { useState, useEffect } from 'react';
import { Minus, Plus, Trash2, MapPin, User, ExternalLink, AlertCircle, CheckSquare, Square, ShoppingBag } from 'lucide-react';
import { api } from '../services/api';

export default function CartScreen({
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onToggleSelection,
  onSelectAll,
  onBack,
  onOrderSuccess,
  telegram,
  savedProfile,
  settings = {}
}) {
  const [deliveryType, setDeliveryType] = useState('courier');
  const [address, setAddress] = useState(savedProfile?.last_address || 'г. Астана, ул. Кабанбай батыра, д. 53');
  const [phone, setPhone] = useState(savedProfile?.phone || '+7 (707) 123-45-67');
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Selected items filter
  const selectedItems = cartItems.filter(item => item.selected !== false);
  const allSelected = cartItems.length > 0 && selectedItems.length === cartItems.length;

  // Price calculations based ONLY on selected items!
  const itemsTotal = selectedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);

  // Delivery costs from dynamic settings
  const freeThreshold = Number(settings.free_delivery_threshold) || 30000;
  const standardDeliveryCost = Number(settings.delivery_cost) || 500;
  const remainingForFree = Math.max(0, freeThreshold - itemsTotal);
  const deliveryCost = deliveryType === 'pickup' ? 0 : (itemsTotal >= freeThreshold ? 0 : standardDeliveryCost);
  const grandTotal = itemsTotal + deliveryCost;

  // Telegram BackButton & MainButton
  useEffect(() => {
    if (telegram) {
      telegram.showBackButton(onBack);

      if (selectedItems.length > 0) {
        const buttonText = `Перейти к оплате (${selectedCount}) • ${grandTotal.toLocaleString('ru-RU')} ₸`;
        telegram.showMainButton(buttonText, handleCheckout, isSubmitting);
      } else {
        telegram.hideMainButton();
      }
    }

    return () => {
      if (telegram) {
        telegram.hideBackButton();
        telegram.hideMainButton();
      }
    };
  }, [telegram, grandTotal, selectedCount, isSubmitting, deliveryType, address, phone, selectedItems]);

  const handleAutofill = () => {
    telegram?.haptics?.selection();
    if (savedProfile) {
      if (savedProfile.last_address) setAddress(savedProfile.last_address);
      if (savedProfile.phone) setPhone(savedProfile.phone);
    } else {
      setAddress('г. Астана, ул. Кабанбай батыра, д. 53');
      setPhone('+7 (707) 123-45-67');
    }
  };

  const generateUUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const handleCheckout = async () => {
    if (isSubmitting) return;

    if (selectedItems.length === 0) {
      setErrorMessage('Пожалуйста, отметьте галочкой товары, которые хотите купить');
      telegram?.haptics?.error();
      return;
    }

    if (deliveryType === 'courier' && !address.trim()) {
      setErrorMessage('Пожалуйста, укажите адрес доставки');
      telegram?.haptics?.error();
      return;
    }

    if (!phone.trim()) {
      setErrorMessage('Пожалуйста, укажите номер телефона');
      telegram?.haptics?.error();
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    telegram?.haptics?.light();

    try {
      const idempotencyKey = generateUUID();

      // Only send selected items! Non-selected items remain in cart.
      const payload = {
        idempotency_key: idempotencyKey,
        delivery_type: deliveryType,
        address: deliveryType === 'courier' ? address : (settings.pickup_address || 'Самовывоз: г. Астана, ул. Достык, 16'),
        phone: phone,
        comment: comment,
        user_name: telegram?.user?.first_name || 'Клиент',
        items: selectedItems.map(item => ({
          product_id: item.product_id,
          variant_id: item.variant_id || null,
          title: item.name,
          variant_name: item.variant_name || null,
          volume_weight: item.volume_weight || null,
          price: item.price,
          quantity: item.quantity,
          image_url: item.image_url
        }))
      };

      const response = await api.createOrder(payload, telegram?.initData);

      telegram?.haptics?.success();
      setIsSubmitting(false);

      if (onOrderSuccess) {
        onOrderSuccess(response.order, selectedItems);
      }
    } catch (err) {
      setIsSubmitting(false);
      telegram?.haptics?.error();

      if (err.status === 409) {
        setErrorMessage(
          'Один из товаров только что забронировали другие покупатели! Пожалуйста, скорректируйте количество.'
        );
      } else {
        setErrorMessage(err.message || 'Ошибка при оформлении заказа');
      }
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="w-20 h-20 bg-[#ECEAE4] rounded-full flex items-center justify-center mb-4 text-[#8A867E]">
          <ShoppingBag size={32} />
        </div>
        <h2 className="text-xl font-bold text-[#1A1A1A] mb-2 font-sans">В корзине пока пусто</h2>
        <p className="text-sm text-[#7A7770] mb-6">
          Вы всегда можете открыть корзину и посмотреть сохраненные товары
        </p>
        <button
          onClick={onBack}
          className="bg-[#222220] text-white px-8 py-3.5 rounded-2xl font-semibold text-[15px] active:scale-95 transition-all shadow-md"
        >
          Перейти в каталог
        </button>
      </div>
    );
  }

  return (
    <div className="pb-36 px-4 max-w-md mx-auto animate-fadeIn">
      {errorMessage && (
        <div className="mb-4 p-3.5 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-[13px] flex items-start space-x-2.5 animate-shake">
          <AlertCircle size={18} className="flex-shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {/* Section 1: Ваш заказ with Select All toggle & Checkboxes */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[17px] font-bold text-[#1A1A1A] font-sans">
            Ваш заказ ({cartItems.length})
          </h2>

          <button
            onClick={() => onSelectAll(!allSelected)}
            className="flex items-center space-x-1.5 text-[12px] font-semibold text-[#5C5952] hover:text-[#1A1A1A] active:scale-95 transition-all"
          >
            {allSelected ? (
              <>
                <CheckSquare size={16} className="text-[#222220]" />
                <span>Снять все</span>
              </>
            ) : (
              <>
                <Square size={16} className="text-[#8E8B82]" />
                <span>Выбрать все</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-3">
          {cartItems.map((item) => {
            const isChecked = item.selected !== false;

            return (
              <div
                key={`${item.product_id}_${item.variant_id || 'base'}`}
                className={`bg-white rounded-2xl p-3 border transition-all flex items-center justify-between shadow-[0_2px_8px_rgba(0,0,0,0.02)] ${
                  isChecked ? 'border-[#ECEAE4]' : 'border-[#ECEAE4]/60 opacity-60'
                }`}
              >
                {/* Checkbox */}
                <button
                  onClick={() => onToggleSelection(item.product_id, item.variant_id, !isChecked)}
                  className="p-1 mr-1 text-[#222220] active:scale-90 transition-all flex-shrink-0"
                  title={isChecked ? 'Снять с покупки' : 'Выбрать для покупки'}
                >
                  {isChecked ? (
                    <div className="w-5 h-5 bg-[#222220] text-white rounded-md flex items-center justify-center">
                      <span className="text-[12px] font-bold">✓</span>
                    </div>
                  ) : (
                    <div className="w-5 h-5 border-2 border-[#C5C2BA] rounded-md" />
                  )}
                </button>

                {/* Thumbnail */}
                <div className="w-14 h-14 bg-[#F7F6F2] rounded-xl overflow-hidden p-1 flex-shrink-0 border border-[#ECEAE4]">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-contain"
                  />
                </div>

                {/* Title & volume */}
                <div className="flex-1 ml-2.5 mr-2">
                  <h4 className="text-[12px] font-bold text-[#1A1A1A] leading-tight uppercase font-sans">
                    {item.name}
                  </h4>
                  {item.variant_name && (
                    <p className="text-[11px] text-[#7A7770] font-medium mt-0.5">
                      Шейд: {item.variant_name}
                    </p>
                  )}
                  <p className="text-[11px] text-[#9E9B93] font-medium mt-0.5">
                    {item.volume_weight || '50 ml'}
                  </p>
                </div>

                {/* Price & Stepper */}
                <div className="flex flex-col items-end space-y-1.5 flex-shrink-0">
                  <span className="text-[13px] font-bold text-[#1A1A1A]">
                    {(item.price * item.quantity).toLocaleString('ru-RU')} ₸
                  </span>

                  <div className="flex items-center space-x-1 bg-[#F2EFE9] rounded-xl p-0.5 border border-[#E5E2DA]">
                    {item.quantity === 1 ? (
                      <button
                        onClick={() => onRemoveItem(item)}
                        className="w-6 h-6 flex items-center justify-center bg-white rounded-lg text-red-500 shadow-xs active:scale-90"
                        title="Удалить"
                      >
                        <Trash2 size={12} />
                      </button>
                    ) : (
                      <button
                        onClick={() => onUpdateQuantity(item, item.quantity - 1)}
                        className="w-6 h-6 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90"
                      >
                        <Minus size={11} strokeWidth={2.4} />
                      </button>
                    )}

                    <span className="text-[12px] font-semibold text-[#1A1A1A] px-1 min-w-[16px] text-center">
                      {item.quantity}
                    </span>

                    <button
                      onClick={() => onUpdateQuantity(item, item.quantity + 1)}
                      disabled={item.max_stock && item.quantity >= item.max_stock}
                      className={`w-6 h-6 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90 ${
                        item.max_stock && item.quantity >= item.max_stock ? 'opacity-30 cursor-not-allowed' : ''
                      }`}
                    >
                      <Plus size={11} strokeWidth={2.4} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {selectedItems.length < cartItems.length && (
          <p className="text-[11px] text-[#8A867E] italic mt-2 text-right">
            Неотмеченные товары останутся в вашей корзине для следующего заказа
          </p>
        )}
      </div>

      {/* Section 2: Способ получения */}
      <div className="mb-6">
        <h2 className="text-[17px] font-bold text-[#1A1A1A] mb-3 font-sans">
          Способ получения
        </h2>

        <div className="bg-[#ECE9E1] p-1 rounded-2xl flex items-center mb-4">
          <button
            onClick={() => {
              telegram?.haptics?.light();
              setDeliveryType('courier');
            }}
            className={`flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 ${
              deliveryType === 'courier'
                ? 'bg-[#222220] text-white shadow-sm'
                : 'text-[#5C5952] hover:text-[#1A1A1A]'
            }`}
          >
            Доставка курьером
          </button>
          <button
            onClick={() => {
              telegram?.haptics?.light();
              setDeliveryType('pickup');
            }}
            className={`flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 ${
              deliveryType === 'pickup'
                ? 'bg-[#222220] text-white shadow-sm'
                : 'text-[#5C5952] hover:text-[#1A1A1A]'
            }`}
          >
            Самовывоз
          </button>
        </div>

        {deliveryType === 'courier' ? (
          <div className="space-y-3.5">
            <div>
              <label className="block text-[13px] font-semibold text-[#1A1A1A] mb-1.5">
                Адрес доставки
              </label>
              <div className="flex items-center bg-[#ECE9E1]/70 rounded-2xl px-3.5 py-3 border border-[#E0DCD4]">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Город, улица, дом, квартира"
                  className="w-full bg-transparent text-[14px] text-[#1A1A1A] outline-none font-medium placeholder-[#A3A09A]"
                />
                <MapPin size={20} className="text-[#383632] ml-2 flex-shrink-0" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[13px] font-semibold text-[#1A1A1A]">
                  Номер телефона
                </label>
                <button
                  type="button"
                  onClick={handleAutofill}
                  className="bg-[#222220] hover:bg-[#333330] text-white text-[11px] font-semibold px-3 py-1 rounded-full active:scale-95 transition-all"
                >
                  Автозаполнение
                </button>
              </div>

              <div className="flex items-center bg-[#ECE9E1]/70 rounded-2xl px-3.5 py-3 border border-[#E0DCD4]">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+7 (7XX) XXX-XX-XX"
                  className="w-full bg-transparent text-[14px] text-[#1A1A1A] outline-none font-medium placeholder-[#A3A09A]"
                />
                <User size={19} className="text-[#383632] ml-2 flex-shrink-0" />
              </div>
            </div>

            <div>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Комментарий курьеру (этаж, подъезд, домофон)"
                className="w-full bg-[#ECE9E1]/70 rounded-2xl px-3.5 py-2.5 text-[13px] text-[#1A1A1A] outline-none border border-[#E0DCD4] placeholder-[#A3A09A]"
              />
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] space-y-3 shadow-xs">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#8A867E] font-semibold block">
                Пункт выдачи
              </span>
              <p className="text-[14px] font-bold text-[#1A1A1A] mt-0.5">
                {settings.pickup_address || 'г. Астана, ул. Достык, д. 16'}
              </p>
              <p className="text-[12px] text-[#7A7770] mt-0.5">
                {settings.pickup_hours || 'Ежедневно с 10:00 до 21:00'}
              </p>
            </div>

            <a
              href="https://2gis.kz/astana"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center text-[12px] font-semibold text-[#222220] bg-[#ECE9E1] px-3.5 py-1.5 rounded-xl hover:bg-[#E0DCD4] transition-all"
            >
              <span>Открыть в 2ГИС</span>
              <ExternalLink size={13} className="ml-1.5" />
            </a>

            <div>
              <label className="text-[12px] font-semibold text-[#1A1A1A] block mb-1">
                Контактный телефон
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-[#ECE9E1]/70 rounded-xl px-3 py-2 text-[13px] text-[#1A1A1A] outline-none border border-[#E0DCD4]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Сумма заказа */}
      <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] mb-6 shadow-xs">
        <h3 className="text-[15px] font-bold text-[#1A1A1A] mb-3 font-sans">
          Сумма заказа
        </h3>

        <div className="space-y-2 text-[14px]">
          <div className="flex justify-between text-[#5C5952]">
            <span>Выбранные товары ({selectedCount})</span>
            <span className="font-semibold text-[#1A1A1A]">
              {itemsTotal.toLocaleString('ru-RU')} ₸
            </span>
          </div>

          <div className="flex justify-between text-[#5C5952]">
            <span>Доставка</span>
            <span className="font-semibold text-[#1A1A1A]">
              {deliveryCost === 0 ? 'Бесплатно' : `${deliveryCost.toLocaleString('ru-RU')} ₸`}
            </span>
          </div>

          {remainingForFree > 0 && deliveryType === 'courier' && itemsTotal > 0 && (
            <p className="text-[11px] text-[#8A867E] italic pt-0.5">
              До бесплатной доставки осталось: {remainingForFree.toLocaleString('ru-RU')} ₸
            </p>
          )}

          <div className="border-t border-[#ECEAE4] pt-2.5 mt-2 flex justify-between items-baseline">
            <span className="text-[15px] font-bold text-[#1A1A1A]">Итого к оплате</span>
            <span className="text-[18px] font-extrabold text-[#1A1A1A]">
              {grandTotal.toLocaleString('ru-RU')} ₸
            </span>
          </div>
        </div>
      </div>

      {/* Checkout Button */}
      <div className="fixed bottom-4 left-0 right-0 z-40 px-4">
        <div className="max-w-md mx-auto">
          <button
            onClick={handleCheckout}
            disabled={isSubmitting || selectedItems.length === 0}
            className={`w-full py-4 rounded-2xl font-bold text-[15px] tracking-wide text-white transition-all duration-200 shadow-float active:scale-[0.98] flex items-center justify-center ${
              isSubmitting || selectedItems.length === 0
                ? 'bg-[#66645E] cursor-not-allowed opacity-75'
                : 'bg-[#222220] hover:bg-[#333330]'
            }`}
          >
            {isSubmitting ? (
              <div className="flex items-center space-x-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Бронирование...</span>
              </div>
            ) : selectedItems.length === 0 ? (
              <span>Выберите товары для покупки</span>
            ) : (
              <span>Оформить заказ ({selectedCount}) • {grandTotal.toLocaleString('ru-RU')} ₸</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
