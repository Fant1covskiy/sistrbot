import React, { useState, useEffect } from 'react';
import { Search, SlidersHorizontal, Eye, EyeOff, Edit2, Plus, Minus, CheckCircle, XCircle, Clock, FileText, Upload, RefreshCw, FolderPlus, Trash2, Save, CreditCard, Layers } from 'lucide-react';
import { api } from '../services/api';

export default function AdminPanel({ onBack, telegram }) {
  const [activeTab, setActiveTab] = useState('inventory'); // 'inventory' | 'categories' | 'orders' | 'settings'
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState({
    kaspi_phone: '',
    kaspi_name: '',
    kaspi_bank: 'Kaspi Gold',
    free_delivery_threshold: '30000',
    delivery_cost: '500',
    pickup_address: 'г. Астана, ул. Достык, 16',
    pickup_hours: 'Ежедневно с 10:00 до 21:00'
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Edit / Add product state
  const [editingProduct, setEditingProduct] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [productForm, setProductForm] = useState({
    name: '',
    category: 'care',
    volume_weight: '50 ml',
    price: 12000,
    old_price: '',
    stock: 10,
    badge: '',
    description: '',
    ingredients: ''
  });
  const [productImageFile, setProductImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [isSavingProduct, setIsSavingProduct] = useState(false);

  // Category editing state
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Settings saving state
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  // Receipt preview
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState(null);

  useEffect(() => {
    loadAllData();
    if (telegram) {
      telegram.showBackButton(onBack);
    }
    return () => {
      if (telegram) telegram.hideBackButton();
    };
  }, [telegram]);

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [prodRes, catRes, orderRes, settRes] = await Promise.all([
        api.getAdminProducts(),
        api.getCategories(),
        api.getAdminOrders(),
        api.getSettings()
      ]);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setOrders(orderRes.orders || []);
      if (settRes.settings) setSettings(settRes.settings);
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Open Edit Product Modal
  const handleOpenEdit = (p) => {
    setEditingProduct(p);
    setProductForm({
      name: p.name,
      category: p.category,
      volume_weight: p.volume_weight || '50 ml',
      price: p.price,
      old_price: p.old_price || '',
      stock: p.stock,
      badge: p.badge || '',
      description: p.description || '',
      ingredients: p.ingredients || ''
    });
    setProductImageFile(null);
    setImagePreviewUrl(p.image_url);
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setProductForm({
      name: '',
      category: categories[0]?.id || 'care',
      volume_weight: '50 ml',
      price: 10000,
      old_price: '',
      stock: 10,
      badge: 'NEW',
      description: '',
      ingredients: ''
    });
    setProductImageFile(null);
    setImagePreviewUrl('/images/essential-moisturizer.webp');
    setShowAddModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setIsSavingProduct(true);

    try {
      const formData = new FormData();
      formData.append('name', productForm.name);
      formData.append('category', productForm.category);
      formData.append('volume_weight', productForm.volume_weight);
      formData.append('price', productForm.price);
      if (productForm.old_price) formData.append('old_price', productForm.old_price);
      formData.append('stock', productForm.stock);
      if (productForm.badge) formData.append('badge', productForm.badge);
      formData.append('description', productForm.description);
      formData.append('ingredients', productForm.ingredients);

      if (productImageFile) {
        formData.append('image', productImageFile);
      }

      if (editingProduct) {
        await api.updateProductFull(editingProduct.id, formData);
      } else {
        await api.createProductFull(formData);
      }

      telegram?.haptics?.success();
      setEditingProduct(null);
      setShowAddModal(false);
      loadAllData();
    } catch (err) {
      alert('Ошибка при сохранении: ' + err.message);
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setProductImageFile(file);
      setImagePreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleStockChange = async (productId, delta) => {
    telegram?.haptics?.light();
    try {
      await api.updateAdminProductStock(productId, { delta });
      setProducts(prev =>
        prev.map(p => (p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleVisibility = async (productId) => {
    telegram?.haptics?.selection();
    try {
      const res = await api.toggleAdminProductVisibility(productId);
      setProducts(prev =>
        prev.map(p => (p.id === productId ? { ...p, is_visible: res.is_visible } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  // Category Actions
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      const res = await api.addAdminCategory({ name: newCatName.trim() });
      setCategories(res.categories || []);
      setNewCatName('');
      telegram?.haptics?.success();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveCategoryName = async (catId) => {
    if (!editingCatName.trim()) return;
    try {
      const res = await api.updateAdminCategory(catId, { name: editingCatName.trim() });
      setCategories(res.categories || []);
      setEditingCatId(null);
      telegram?.haptics?.success();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteCategory = async (catId) => {
    if (!confirm('Удалить эту категорию?')) return;
    try {
      const res = await api.deleteAdminCategory(catId);
      setCategories(res.categories || []);
      telegram?.haptics?.light();
    } catch (err) {
      alert(err.message);
    }
  };

  // Save Settings (Kaspi requisites)
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await api.updateSettings(settings);
      setSettingsSuccess(true);
      telegram?.haptics?.success();
      setTimeout(() => setSettingsSuccess(false), 2500);
    } catch (err) {
      alert('Ошибка при сохранении настроек: ' + err.message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Order status change
  const handleOrderStatus = async (orderId, status) => {
    telegram?.haptics?.selection();
    try {
      await api.updateAdminOrderStatus(orderId, status);
      telegram?.haptics?.success();
      loadAllData();
    } catch (err) {
      alert('Ошибка при обновлении статуса: ' + err.message);
    }
  };

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLowStock = lowStockOnly ? p.stock < 10 : true;
    return matchesSearch && matchesLowStock;
  });

  return (
    <div className="min-h-screen bg-[#F7F6F2] pb-28 px-4 max-w-md mx-auto animate-fadeIn">
      {/* Top Tabs */}
      <div className="grid grid-cols-4 gap-1 bg-[#ECE9E1] p-1 rounded-2xl mb-4 mt-2">
        <button
          onClick={() => { telegram?.haptics?.light(); setActiveTab('inventory'); }}
          className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
            activeTab === 'inventory' ? 'bg-[#222220] text-white shadow-xs' : 'text-[#5C5952]'
          }`}
        >
          Товары
        </button>

        <button
          onClick={() => { telegram?.haptics?.light(); setActiveTab('categories'); }}
          className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
            activeTab === 'categories' ? 'bg-[#222220] text-white shadow-xs' : 'text-[#5C5952]'
          }`}
        >
          Категории
        </button>

        <button
          onClick={() => { telegram?.haptics?.light(); setActiveTab('orders'); }}
          className={`py-2 rounded-xl text-[11px] font-bold transition-all relative ${
            activeTab === 'orders' ? 'bg-[#222220] text-white shadow-xs' : 'text-[#5C5952]'
          }`}
        >
          <span>Заказы</span>
          {orders.filter(o => o.status === 'checking' || o.status === 'waiting_payment').length > 0 && (
            <span className="ml-1 px-1 bg-amber-500 text-white text-[9px] rounded-full font-bold">
              {orders.filter(o => o.status === 'checking' || o.status === 'waiting_payment').length}
            </span>
          )}
        </button>

        <button
          onClick={() => { telegram?.haptics?.light(); setActiveTab('settings'); }}
          className={`py-2 rounded-xl text-[11px] font-bold transition-all ${
            activeTab === 'settings' ? 'bg-[#222220] text-white shadow-xs' : 'text-[#5C5952]'
          }`}
        >
          Kaspi
        </button>
      </div>

      {/* ================= TAB 1: INVENTORY ================= */}
      {activeTab === 'inventory' && (
        <>
          <div className="flex items-center space-x-2.5 mb-4">
            <div className="flex-1 flex items-center bg-[#ECE9E1]/80 rounded-2xl px-3 py-2 border border-[#E0DCD4]">
              <Search size={17} className="text-[#8E8B82] mr-2 flex-shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск товаров..."
                className="w-full bg-transparent text-[13px] outline-none placeholder-[#A3A09A]"
              />
            </div>

            <button
              onClick={() => { telegram?.haptics?.light(); setLowStockOnly(!lowStockOnly); }}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-2xl border text-[12px] font-medium transition-all ${
                lowStockOnly
                  ? 'bg-[#222220] text-white border-[#222220]'
                  : 'bg-[#ECE9E1]/80 text-[#383632] border-[#E0DCD4]'
              }`}
            >
              <span>Мало</span>
              <SlidersHorizontal size={13} />
            </button>
          </div>

          <div className="space-y-3">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl p-3 border border-[#ECEAE4] flex items-center justify-between shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
              >
                <div className="w-14 h-14 bg-[#F7F6F2] rounded-xl overflow-hidden p-1 flex-shrink-0 border border-[#ECEAE4]">
                  <img src={p.image_url} alt={p.name} className="w-full h-full object-contain" />
                </div>

                <div className="flex-1 ml-3 mr-2">
                  <h4 className="text-[12px] font-bold text-[#1A1A1A] leading-tight uppercase font-sans">
                    {p.name}
                  </h4>
                  <p className="text-[11px] text-[#7A7770] font-medium mt-0.5">
                    {p.volume_weight} • {p.price.toLocaleString('ru-RU')} ₸
                  </p>
                  <p className="text-[11px] font-semibold text-[#383632] mt-1">
                    Остаток: <span className={p.stock < 5 ? 'text-red-600 font-bold' : ''}>{p.stock} шт.</span>
                    {p.reserved_stock > 0 && (
                      <span className="text-amber-600 font-normal ml-1">
                        (в брони: {p.reserved_stock})
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center space-x-1.5">
                  <div className="flex items-center bg-[#F2EFE9] rounded-xl p-0.5 border border-[#E5E2DA]">
                    <button
                      onClick={() => handleStockChange(p.id, -5)}
                      className="w-7 h-7 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90"
                    >
                      <Minus size={11} strokeWidth={2.4} />
                    </button>
                    <span className="text-[11px] font-semibold text-[#1A1A1A] px-1 text-center min-w-[28px]">
                      5
                    </span>
                    <button
                      onClick={() => handleStockChange(p.id, 5)}
                      className="w-7 h-7 flex items-center justify-center bg-white rounded-lg text-[#222220] shadow-xs active:scale-90"
                    >
                      <Plus size={11} strokeWidth={2.4} />
                    </button>
                  </div>

                  <div className="flex flex-col space-y-1">
                    <button
                      onClick={() => handleToggleVisibility(p.id)}
                      className={`w-7 h-7 flex items-center justify-center rounded-lg border ${
                        p.is_visible
                          ? 'bg-[#F2EFE9] text-[#222220] border-[#E5E2DA]'
                          : 'bg-red-50 text-red-500 border-red-200'
                      }`}
                      title={p.is_visible ? 'Скрыть с витрины' : 'Показать'}
                    >
                      {p.is_visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>

                    <button
                      onClick={() => handleOpenEdit(p)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#222220] text-white active:scale-90 shadow-xs"
                      title="Редактировать товар (название, цену, фото)"
                    >
                      <Edit2 size={11} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="fixed bottom-4 left-0 right-0 z-40 px-4">
            <div className="max-w-md mx-auto">
              <button
                onClick={handleOpenAdd}
                className="w-full py-4 bg-[#222220] hover:bg-[#333330] text-white rounded-2xl font-bold text-[15px] shadow-float active:scale-[0.98] transition-all flex items-center justify-center space-x-1.5"
              >
                <span>+ Добавить товар</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ================= TAB 2: CATEGORIES ================= */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] shadow-xs">
            <h3 className="text-[14px] font-bold text-[#1A1A1A] mb-2 font-sans">
              Добавить новую категорию
            </h3>
            <form onSubmit={handleAddCategory} className="flex space-x-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Например: Парфюм, Макияж..."
                className="flex-1 bg-[#F7F6F2] rounded-xl px-3 py-2 text-[13px] border border-[#ECEAE4] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#222220] text-white rounded-xl text-[13px] font-bold active:scale-95"
              >
                Добавить
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] shadow-xs space-y-2.5">
            <h3 className="text-[14px] font-bold text-[#1A1A1A] mb-2 font-sans">
              Существующие категории ({categories.length})
            </h3>

            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-2.5 bg-[#F9F8F5] rounded-xl border border-[#ECEAE4]">
                {editingCatId === c.id ? (
                  <div className="flex items-center space-x-2 flex-1 mr-2">
                    <input
                      type="text"
                      autoFocus
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      className="w-full bg-white rounded-lg px-2.5 py-1 text-[13px] border border-[#222220]"
                    />
                    <button
                      onClick={() => handleSaveCategoryName(c.id)}
                      className="px-2.5 py-1 bg-[#222220] text-white text-[11px] font-bold rounded-lg"
                    >
                      Ок
                    </button>
                  </div>
                ) : (
                  <div className="flex-1">
                    <span className="text-[13px] font-bold text-[#1A1A1A]">{c.name}</span>
                    <span className="text-[11px] text-[#8E8B82] ml-2">ID: {c.id}</span>
                  </div>
                )}

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => {
                      setEditingCatId(c.id);
                      setEditingCatName(c.name);
                    }}
                    className="p-1.5 text-[#5C5952] hover:text-black"
                    title="Переименовать"
                  >
                    <Edit2 size={13} />
                  </button>

                  <button
                    onClick={() => handleDeleteCategory(c.id)}
                    className="p-1.5 text-red-500 hover:text-red-700"
                    title="Удалить категорию"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 3: ORDERS ================= */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-bold text-[#1A1A1A]">Все заказы ({orders.length})</span>
            <button onClick={loadAllData} className="text-[12px] text-[#5C5952] flex items-center hover:text-black">
              <RefreshCw size={12} className="mr-1" /> Обновить
            </button>
          </div>

          {orders.map((ord) => {
            const statusBadges = {
              waiting_payment: { label: 'Ожидает оплаты (бронь 25 мин)', color: 'bg-amber-100 text-amber-800' },
              checking: { label: 'Чек загружен / Проверить оплату', color: 'bg-blue-100 text-blue-900 font-bold' },
              paid: { label: 'Оплачен (Уведомление отправлено)', color: 'bg-green-100 text-green-800' },
              cancelled: { label: 'Отменен (бронь снята)', color: 'bg-gray-100 text-gray-700' }
            };
            const badge = statusBadges[ord.status] || { label: ord.status, color: 'bg-gray-100' };

            return (
              <div key={ord.id} className="bg-white rounded-2xl p-4 border border-[#ECEAE4] shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[14px] font-bold text-[#1A1A1A]">#{ord.id}</span>
                    <span className="text-[12px] text-[#8E8B82] ml-2">
                      {new Date(ord.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.color}`}>
                    {badge.label}
                  </span>
                </div>

                <div className="text-[12px] text-[#383632] space-y-1 bg-[#F9F8F5] p-2.5 rounded-xl border border-[#ECEAE4]">
                  <div className="flex justify-between">
                    <span className="text-[#7A7770]">Клиент:</span>
                    <span className="font-semibold">{ord.user_name || 'Клиент'} ({ord.phone})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7A7770]">Доставка:</span>
                    <span>{ord.delivery_type === 'courier' ? 'Курьер' : 'Самовывоз'}</span>
                  </div>
                  {ord.address && (
                    <div className="flex justify-between">
                      <span className="text-[#7A7770]">Адрес:</span>
                      <span className="truncate max-w-[200px]">{ord.address}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[#ECEAE4] pt-1">
                    <span className="text-[#7A7770]">Сумма:</span>
                    <span className="font-extrabold text-[#1A1A1A]">{ord.total_amount?.toLocaleString('ru-RU')} ₸</span>
                  </div>
                </div>

                {/* Items */}
                <div className="text-[12px] text-[#5C5952] space-y-0.5">
                  {ord.items?.map((it, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{it.title} {it.variant_name ? `(${it.variant_name})` : ''} × {it.quantity}</span>
                      <span>{(it.price * it.quantity).toLocaleString('ru-RU')} ₸</span>
                    </div>
                  ))}
                </div>

                {/* Attached Receipt from website */}
                {ord.receipt_url && (
                  <div className="bg-[#EBF3FF] border border-[#BFDBFE] p-2.5 rounded-xl flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <FileText size={18} className="text-blue-600" />
                      <div>
                        <p className="text-[12px] font-bold text-blue-900">Чек от покупателя</p>
                        <p className="text-[10px] text-blue-700 truncate max-w-[150px]">{ord.receipt_name || 'чек.jpg'}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setPreviewReceiptUrl(ord.receipt_url)}
                      className="text-[11px] font-bold text-blue-700 bg-white px-3 py-1 rounded-lg border border-blue-200"
                    >
                      Смотреть
                    </button>
                  </div>
                )}

                {/* Action Buttons: Confirm & Bot Notification */}
                <div className="flex items-center space-x-2 pt-1 border-t border-[#F2EFE9]">
                  {ord.status !== 'paid' && (
                    <button
                      onClick={() => handleOrderStatus(ord.id, 'paid')}
                      className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-[12px] font-bold flex items-center justify-center space-x-1 active:scale-95 transition-all shadow-xs"
                    >
                      <CheckCircle size={14} />
                      <span>Подтвердить оплату</span>
                    </button>
                  )}
                  {ord.status !== 'cancelled' && (
                    <button
                      onClick={() => handleOrderStatus(ord.id, 'cancelled')}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-[12px] font-semibold"
                    >
                      Отменить
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= TAB 4: KASPI SETTINGS ================= */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-4 border border-[#ECEAE4] shadow-xs">
            <div className="flex items-center space-x-2 mb-3">
              <CreditCard size={18} className="text-[#222220]" />
              <h3 className="text-[15px] font-bold text-[#1A1A1A] font-sans">
                Реквизиты для оплаты Kaspi
              </h3>
            </div>

            {settingsSuccess && (
              <div className="bg-green-50 text-green-700 text-[12px] p-2.5 rounded-xl border border-green-200 mb-3 font-semibold">
                ✓ Настройки успешно сохранены!
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-3.5">
              <div>
                <label className="text-[12px] font-semibold text-[#1A1A1A] block mb-1">
                  Номер телефона Kaspi
                </label>
                <input
                  type="text"
                  value={settings.kaspi_phone || ''}
                  onChange={(e) => setSettings({ ...settings, kaspi_phone: e.target.value })}
                  placeholder="+7 (701) 555-44-33"
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[14px] font-mono outline-none"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#1A1A1A] block mb-1">
                  Имя получателя (ФИО)
                </label>
                <input
                  type="text"
                  value={settings.kaspi_name || ''}
                  onChange={(e) => setSettings({ ...settings, kaspi_name: e.target.value })}
                  placeholder="Алия Б."
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#1A1A1A] block mb-1">
                  Банк
                </label>
                <input
                  type="text"
                  value={settings.kaspi_bank || 'Kaspi Gold'}
                  onChange={(e) => setSettings({ ...settings, kaspi_bank: e.target.value })}
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F2EFE9]">
                <div>
                  <label className="text-[11px] font-semibold block mb-1">Бесплатная доставка от (₸)</label>
                  <input
                    type="number"
                    value={settings.free_delivery_threshold || '30000'}
                    onChange={(e) => setSettings({ ...settings, free_delivery_threshold: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold block mb-1">Стоимость доставки (₸)</label>
                  <input
                    type="number"
                    value={settings.delivery_cost || '500'}
                    onChange={(e) => setSettings({ ...settings, delivery_cost: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#1A1A1A] block mb-1">
                  Адрес самовывоза
                </label>
                <input
                  type="text"
                  value={settings.pickup_address || ''}
                  onChange={(e) => setSettings({ ...settings, pickup_address: e.target.value })}
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSavingSettings}
                className="w-full py-3 bg-[#222220] hover:bg-[#333330] text-white rounded-xl text-[14px] font-bold active:scale-95 transition-all flex items-center justify-center space-x-1.5 shadow-xs"
              >
                <Save size={16} />
                <span>{isSavingSettings ? 'Сохранение...' : 'Сохранить реквизиты'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDIT / CREATE PRODUCT ================= */}
      {(editingProduct || showAddModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full shadow-2xl max-h-[92vh] overflow-y-auto no-scrollbar">
            <h3 className="text-[17px] font-bold text-[#1A1A1A] mb-3">
              {editingProduct ? 'Редактировать товар' : 'Новый товар'}
            </h3>

            <form onSubmit={handleSaveProduct} className="space-y-3">
              {/* Image Preview & Upload */}
              <div className="flex items-center space-x-3 bg-[#F7F6F2] p-2.5 rounded-2xl border border-[#ECEAE4]">
                <div className="w-16 h-16 bg-white rounded-xl overflow-hidden border border-[#ECEAE4] flex items-center justify-center flex-shrink-0">
                  <img src={imagePreviewUrl} alt="Preview" className="w-full h-full object-contain" />
                </div>
                <div className="flex-1">
                  <label className="inline-block py-1.5 px-3 bg-[#222220] text-white text-[11px] font-bold rounded-lg cursor-pointer hover:bg-[#333330]">
                    <span>Загрузить фото</span>
                    <input type="file" accept="image/*" onChange={handleImageFileChange} className="hidden" />
                  </label>
                  <p className="text-[10px] text-[#8E8B82] mt-1">Автоконвертация в .webp</p>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold block mb-1">Название товара</label>
                <input
                  required
                  type="text"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  placeholder="ESSENTIAL MOISTURIZER"
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Категория</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-2.5 py-2 text-[13px] outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Объем / Вес</label>
                  <input
                    type="text"
                    value={productForm.volume_weight}
                    onChange={(e) => setProductForm({ ...productForm, volume_weight: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Цена (₸)</label>
                  <input
                    required
                    type="number"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Старая цена (скидка)</label>
                  <input
                    type="number"
                    value={productForm.old_price}
                    onChange={(e) => setProductForm({ ...productForm, old_price: e.target.value })}
                    placeholder="Например: 15000"
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Остаток на складе</label>
                  <input
                    required
                    type="number"
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[12px] font-semibold block mb-1">Бейдж</label>
                  <input
                    type="text"
                    value={productForm.badge}
                    onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
                    placeholder="NEW / BESTSELLER / -15%"
                    className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[13px] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold block mb-1">Описание</label>
                <textarea
                  rows={2}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[12px] outline-none"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold block mb-1">Состав</label>
                <textarea
                  rows={2}
                  value={productForm.ingredients}
                  onChange={(e) => setProductForm({ ...productForm, ingredients: e.target.value })}
                  className="w-full bg-[#F7F6F2] border border-[#ECEAE4] rounded-xl px-3 py-2 text-[12px] outline-none"
                />
              </div>

              <div className="flex space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setEditingProduct(null); setShowAddModal(false); }}
                  className="flex-1 py-2.5 rounded-xl border border-[#ECEAE4] text-[13px] font-semibold text-[#5C5952]"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSavingProduct}
                  className="flex-1 py-2.5 rounded-xl bg-[#222220] text-white text-[13px] font-semibold shadow-xs"
                >
                  {isSavingProduct ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View Receipt */}
      {previewReceiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-white rounded-2xl p-4 max-w-sm w-full">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-[14px]">Чек покупателя</h3>
              <button onClick={() => setPreviewReceiptUrl(null)} className="p-1 text-gray-500">✕</button>
            </div>
            <img src={previewReceiptUrl} alt="Чек" className="w-full max-h-[60vh] object-contain rounded-xl bg-gray-100" />
            <button
              onClick={() => setPreviewReceiptUrl(null)}
              className="w-full mt-3 py-2.5 bg-[#222220] text-white rounded-xl font-semibold text-[13px]"
            >
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
