import React, { useState, useEffect, useMemo } from 'react';
import Header from './components/Header';
import CategoryChips from './components/CategoryChips';
import SkeletonGrid from './components/SkeletonGrid';
import ProductCard from './components/ProductCard';
import FloatingCartBar from './components/FloatingCartBar';
import ProductDetailModal from './components/ProductDetailModal';
import CartScreen from './components/CartScreen';
import AdminPanel from './components/AdminPanel';
import OrderSuccessModal from './components/OrderSuccessModal';
import CustomerOrdersModal from './components/CustomerOrdersModal';
import SecretAdminModal from './components/SecretAdminModal';
import { useTelegram } from './hooks/useTelegram';
import { api } from './services/api';

export default function App() {
  const telegram = useTelegram();

  // Screens: 'catalog' | 'cart' | 'admin'
  const [activeScreen, setActiveScreen] = useState('catalog');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({});
  const [cartItems, setCartItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Panels
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [savedProfile, setSavedProfile] = useState(null);
  const [showOrdersModal, setShowOrdersModal] = useState(false);
  const [showSecretAdminModal, setShowSecretAdminModal] = useState(false);

  // Admin & Sister recognition
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminMode, setAdminMode] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, [telegram.initData]);

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      // 1. Fetch catalog, categories and store settings in parallel
      const [catalogData, catData, settData, cartData, profileData, adminCheck] = await Promise.all([
        api.getCatalog(),
        api.getCategories(),
        api.getSettings(),
        api.getCart(telegram.initData),
        api.getUserProfile(telegram.initData),
        api.checkAdmin(telegram.initData)
      ]);

      setProducts(catalogData.products || []);
      setCategories(catData.categories || []);
      setSettings(settData.settings || {});
      setCartItems(cartData.items || []);
      setSavedProfile(profileData.profile || null);

      const hasAdmin = Boolean(adminCheck.isAdmin) || Boolean(localStorage.getItem('admin_secret_token'));
      setIsAdmin(hasAdmin);
      if (hasAdmin && !adminMode) {
        // If sister opened from Telegram admin account, she can be in admin mode
        // but default to catalog so she can browse or switch
      }
    } catch (err) {
      console.error('Error loading initial data:', err);
    } finally {
      setTimeout(() => setIsLoading(false), 300);
    }
  };

  const handleToggleAdminMode = () => {
    telegram.haptics.selection();
    const next = !adminMode;
    setAdminMode(next);
    if (next) {
      setActiveScreen('admin');
    } else {
      setActiveScreen('catalog');
    }
  };

  const handleSecretAdminSuccess = () => {
    setIsAdmin(true);
    setAdminMode(true);
    setActiveScreen('admin');
  };

  // Filter products by category and search
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat =
        activeCategory === 'all' ? true : p.category === activeCategory;
      const matchSearch =
        searchQuery.trim() === ''
          ? true
          : p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            p.description?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [products, activeCategory, searchQuery]);

  // Cart total calculations (based on selected items only for checkout, or total count for badge)
  const totalCartCount = useMemo(() => {
    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  }, [cartItems]);

  const selectedCartCount = useMemo(() => {
    return cartItems.filter(it => it.selected !== false).reduce((sum, item) => sum + item.quantity, 0);
  }, [cartItems]);

  const selectedCartPrice = useMemo(() => {
    return cartItems.filter(it => it.selected !== false).reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cartItems]);

  // Cart Operations
  const handleAddToCart = async (product, variant = null) => {
    telegram.haptics.light();
    const variantId = variant?.id || null;
    const existingIndex = cartItems.findIndex(
      (it) => it.product_id === product.id && it.variant_id === variantId
    );

    let nextQuantity = 1;
    if (existingIndex > -1) {
      nextQuantity = cartItems[existingIndex].quantity + 1;
    }

    const updatedCart = [...cartItems];
    if (existingIndex > -1) {
      updatedCart[existingIndex].quantity = nextQuantity;
      updatedCart[existingIndex].selected = true; // Automatically select newly added item
    } else {
      updatedCart.push({
        id: Date.now(),
        product_id: product.id,
        variant_id: variantId,
        name: product.name,
        variant_name: variant?.name || null,
        color_hex: variant?.color_hex || null,
        volume_weight: product.volume_weight,
        price: variant ? variant.price : product.price,
        quantity: 1,
        selected: true,
        image_url: product.image_url,
        max_stock: variant ? variant.stock : product.stock
      });
    }
    setCartItems(updatedCart);

    try {
      await api.syncCartItem(product.id, variantId, nextQuantity, 1, telegram.initData);
    } catch (err) {
      console.error('Cart sync error:', err);
    }
  };

  const handleUpdateQuantity = async (productOrCartItem, newQuantity) => {
    telegram.haptics.light();
    const productId = productOrCartItem.product_id || productOrCartItem.id;
    const variantId = productOrCartItem.variant_id || null;

    if (newQuantity <= 0) {
      setCartItems((prev) =>
        prev.filter((it) => !(it.product_id === productId && it.variant_id === variantId))
      );
    } else {
      setCartItems((prev) =>
        prev.map((it) =>
          it.product_id === productId && it.variant_id === variantId
            ? { ...it, quantity: newQuantity }
            : it
        )
      );
    }

    try {
      await api.syncCartItem(productId, variantId, newQuantity, 1, telegram.initData);
    } catch (err) {
      console.error('Cart sync error:', err);
    }
  };

  const handleRemoveItem = async (cartItem) => {
    handleUpdateQuantity(cartItem, 0);
  };

  // Toggle selection of specific cart item (partial checkout!)
  const handleToggleCartSelection = async (productId, variantId, selected) => {
    telegram.haptics.light();
    setCartItems((prev) =>
      prev.map((it) =>
        it.product_id === productId && it.variant_id === variantId
          ? { ...it, selected }
          : it
      )
    );
    try {
      await api.toggleCartSelection(productId, variantId, selected, telegram.initData);
    } catch (err) {
      console.error('Toggle selection error:', err);
    }
  };

  const handleSelectAllCart = async (selected) => {
    telegram.haptics.light();
    setCartItems((prev) => prev.map((it) => ({ ...it, selected })));
    try {
      await api.selectAllCart(selected, telegram.initData);
    } catch (err) {
      console.error('Select all error:', err);
    }
  };

  // When order is placed, only the selected purchased items are removed!
  const handleOrderSuccess = (order, purchasedItems) => {
    const purchasedIds = new Set(
      purchasedItems.map(p => `${p.product_id}_${p.variant_id || 'base'}`)
    );
    setCartItems(prev =>
      prev.filter(it => !purchasedIds.has(`${it.product_id}_${it.variant_id || 'base'}`))
    );
    setCreatedOrder(order);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1A1A1A] flex flex-col font-sans selection:bg-[#E2DFD7]">
      {/* Screen 1: CATALOG (Main Showcase) */}
      {activeScreen === 'catalog' && (
        <div className="flex-1 pb-24">
          <Header
            title="MINIMAL BEAUTY"
            isAdmin={isAdmin}
            adminMode={adminMode}
            onToggleAdminMode={handleToggleAdminMode}
            onCartClick={() => {
              telegram.haptics.light();
              setActiveScreen('cart');
            }}
            onOrdersClick={() => {
              telegram.haptics.light();
              setShowOrdersModal(true);
            }}
            cartCount={totalCartCount}
            onSearchChange={(q) => setSearchQuery(q)}
            onSecretAdminTrigger={() => setShowSecretAdminModal(true)}
          />

          <CategoryChips
            categories={categories}
            activeCategory={activeCategory}
            onSelectCategory={(cat) => setActiveCategory(cat)}
            onHaptic={() => telegram.haptics.light()}
          />

          <main className="mt-2.5">
            {isLoading ? (
              <SkeletonGrid />
            ) : filteredProducts.length === 0 ? (
              <div className="text-center py-16 text-[#8E8B82]">
                <p className="text-[15px] font-semibold">Товары не найдены</p>
                <p className="text-[13px] mt-1">Попробуйте выбрать другую категорию</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 px-4 max-w-md mx-auto">
                {filteredProducts.map((prod) => {
                  const cartItem = cartItems.find(
                    (it) => it.product_id === prod.id && !it.variant_id
                  );
                  const qty = cartItem ? cartItem.quantity : 0;

                  return (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      cartQuantity={qty}
                      onAddToCart={(p) => handleAddToCart(p)}
                      onUpdateQuantity={(p, q) => handleUpdateQuantity(p, q)}
                      onOpenDetails={(p) => {
                        telegram.haptics.selection();
                        setSelectedProduct(p);
                      }}
                      onHaptic={(type) => telegram.haptics[type]?.()}
                    />
                  );
                })}
              </div>
            )}
          </main>

          {/* Floating Cart Bar at bottom */}
          <FloatingCartBar
            totalItems={totalCartCount}
            totalPrice={selectedCartCount > 0 ? selectedCartPrice : cartItems.reduce((s, it) => s + it.price * it.quantity, 0)}
            onClick={() => {
              telegram.haptics.light();
              setActiveScreen('cart');
            }}
            onHaptic={() => telegram.haptics.light()}
          />
        </div>
      )}

      {/* Screen 2: CART / CHECKOUT */}
      {activeScreen === 'cart' && (
        <div className="flex-1">
          <Header
            title="Корзина"
            showBack={true}
            onBackClick={() => {
              telegram.haptics.light();
              setActiveScreen('catalog');
            }}
            isAdmin={isAdmin}
            adminMode={adminMode}
            onToggleAdminMode={handleToggleAdminMode}
            onOrdersClick={() => setShowOrdersModal(true)}
            cartCount={totalCartCount}
          />

          <CartScreen
            cartItems={cartItems}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onToggleSelection={handleToggleCartSelection}
            onSelectAll={handleSelectAllCart}
            onBack={() => {
              telegram.haptics.light();
              setActiveScreen('catalog');
            }}
            onOrderSuccess={handleOrderSuccess}
            telegram={telegram}
            savedProfile={savedProfile}
            settings={settings}
          />
        </div>
      )}

      {/* Screen 3: ADMIN PANEL */}
      {activeScreen === 'admin' && (
        <div className="flex-1">
          <Header
            title="ПАНЕЛЬ УПРАВЛЕНИЯ"
            showBack={true}
            onBackClick={() => {
              telegram.haptics.light();
              setAdminMode(false);
              setActiveScreen('catalog');
            }}
            isAdmin={true}
            adminMode={true}
            onToggleAdminMode={handleToggleAdminMode}
          />

          <AdminPanel
            onBack={() => {
              telegram.haptics.light();
              setAdminMode(false);
              setActiveScreen('catalog');
            }}
            telegram={telegram}
          />
        </div>
      )}

      {/* Bottom Sheet Modal: PRODUCT DETAIL */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={(p, v) => handleAddToCart(p, v)}
          telegram={telegram}
        />
      )}

      {/* Success Modal with In-App Receipt Upload */}
      {createdOrder && (
        <OrderSuccessModal
          order={createdOrder}
          settings={settings}
          onClose={() => {
            setCreatedOrder(null);
            setActiveScreen('catalog');
          }}
          onOpenOrders={() => {
            setCreatedOrder(null);
            setShowOrdersModal(true);
          }}
          telegram={telegram}
        />
      )}

      {/* Customer Orders & Real-time Status Tracker Modal */}
      {showOrdersModal && (
        <CustomerOrdersModal
          onClose={() => setShowOrdersModal(false)}
          telegram={telegram}
        />
      )}

      {/* Secret PIN Modal for Sister's Hidden Admin Access */}
      <SecretAdminModal
        isOpen={showSecretAdminModal}
        onClose={() => setShowSecretAdminModal(false)}
        onSuccess={handleSecretAdminSuccess}
        telegram={telegram}
      />
    </div>
  );
}
