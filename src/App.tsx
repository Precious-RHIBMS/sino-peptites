import { useEffect, useMemo, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AnnouncementBar } from './components/AnnouncementBar';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CategoryGrid } from './components/CategoryGrid';
import { CheckoutView } from './components/CheckoutView';
import { CookieBanner } from './components/CookieBanner';
import { Footer } from './components/Footer';
import { GeminiChatWidget } from './components/GeminiChatWidget';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { PolicyModal } from './components/PolicyModal';
import { ProductGrid, SortOption } from './components/ProductGrid';
import { ProductModal } from './components/ProductModal';
import { StoryAndCertificates } from './components/StoryAndCertificates';
import { TelegramSupportButton } from './components/TelegramSupportButton';
import { TestimonialsSection } from './components/TestimonialsSection';
import { useAuth } from './context/AuthContext';
import {
  resolveBankTransferDetails,
  resolveBtcReceiverAddress,
} from './lib/paymentConfig';
import { CATEGORIES, CERTIFICATES, PRODUCTS, STORE_CONFIG, TESTIMONIALS } from './products.js';
import { CartItem, PolicyType, Product } from './types';

const CART_STORAGE_KEY = 'sinopepts_cart_v1';
const COUNTRY_STORAGE_KEY = 'sinopepts_country_v1';

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function getInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        typeof item.variantId === 'string' &&
        typeof item.unitPrice === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function getInitialCountry(): string {
  try {
    const stored = window.localStorage.getItem(COUNTRY_STORAGE_KEY);
    if (stored && stored.trim().length >= 2) {
      return stored.trim();
    }
  } catch {
    // Ignore storage errors
  }
  return 'United States';
}

/**
 * sino_pepts Single-Page Storefront Application
 * Coordinates product discovery, variant modal, persistent cart drawer,
 * protected /admin console, Bitcoin (BTC) checkout, and authenticated Gemini assistant.
 */
export default function App() {
  const { user, profile, preferences, websiteSettings } = useAuth();

  const [cartItems, setCartItems] = useState<CartItem[]>(getInitialCart);
  const [selectedCountry, setSelectedCountry] = useState<string>(getInitialCountry);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [currentView, setCurrentView] = useState<'store' | 'about' | 'checkout' | 'admin'>(() =>
    typeof window !== 'undefined' && isAdminPath(window.location.pathname) ? 'admin' : 'store'
  );
  const [activePolicy, setActivePolicy] = useState<PolicyType>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const effectiveBrandName = websiteSettings?.brandName || STORE_CONFIG.brandName;
  const effectiveTagline = websiteSettings?.tagline || STORE_CONFIG.tagline;
  const effectiveContact = useMemo(
    () => ({
      ...STORE_CONFIG.contact,
      email: websiteSettings?.supportEmail || STORE_CONFIG.contact.email,
      phone: websiteSettings?.supportPhone || STORE_CONFIG.contact.phone,
    }),
    [websiteSettings?.supportEmail, websiteSettings?.supportPhone]
  );
  const effectiveBtcReceiverAddress = resolveBtcReceiverAddress(
    websiteSettings?.btcReceiverAddress
  );
  const effectiveBankTransferDetails = useMemo(
    () => resolveBankTransferDetails(websiteSettings),
    [websiteSettings]
  );
  const showAnnouncementBar = websiteSettings?.announcementEnabled ?? true;

  // Persist cart items to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [cartItems]);

  // Persist selected country to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, selectedCountry);
    } catch {
      // Ignore storage errors
    }
  }, [selectedCountry]);

  // Sync preferred country from signed-in account preferences/profile
  useEffect(() => {
    const syncedCountry = preferences?.preferredCountry || profile?.preferredCountry;
    if (syncedCountry && syncedCountry.trim().length >= 2) {
      setSelectedCountry(syncedCountry);
    }
  }, [preferences?.preferredCountry, profile?.preferredCountry]);

  // Keep browser history in sync with /admin route
  useEffect(() => {
    const handlePopState = () => {
      if (isAdminPath(window.location.pathname)) {
        setCurrentView('admin');
      } else {
        setCurrentView((prev) => (prev === 'admin' ? 'store' : prev));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update browser document title
  useEffect(() => {
    if (currentView === 'admin') {
      document.title = `Admin — ${effectiveBrandName}`;
    } else if (currentView === 'checkout') {
      document.title = `Checkout — ${effectiveBrandName}`;
    } else if (currentView === 'about') {
      document.title = `About — ${effectiveBrandName}`;
    } else {
      document.title = `${effectiveBrandName} — ${effectiveTagline}`;
    }
  }, [currentView, effectiveBrandName, effectiveTagline]);

  // Cart totals
  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );
  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cartItems]
  );
  const shippingFee =
    subtotal === 0 || subtotal >= STORE_CONFIG.freeShippingThreshold ? 0 : STORE_CONFIG.shippingFee;
  const total = subtotal + shippingFee;

  // Filtered and sorted products
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = (PRODUCTS as Product[]).filter((product) => {
      const matchesCategory =
        activeCategory === 'all' || product.categoryId === activeCategory;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.categoryName.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query) ||
        product.shortDescription.toLowerCase().includes(query);

      return matchesCategory && matchesQuery;
    });

    if (sortBy === 'price-asc') {
      return [...matched].sort(
        (a, b) =>
          Math.min(...a.variants.map((v) => v.price)) -
          Math.min(...b.variants.map((v) => v.price))
      );
    }

    if (sortBy === 'price-desc') {
      return [...matched].sort(
        (a, b) =>
          Math.min(...b.variants.map((v) => v.price)) -
          Math.min(...a.variants.map((v) => v.price))
      );
    }

    return matched;
  }, [activeCategory, searchQuery, sortBy]);

  const relatedProducts = useMemo(() => {
    if (!selectedProduct) return [];
    const catalog = PRODUCTS as Product[];
    const sameCategory = catalog.filter(
      (p) => p.id !== selectedProduct.id && p.categoryId === selectedProduct.categoryId
    );
    if (sameCategory.length >= 4) {
      return sameCategory.slice(0, 4);
    }
    const others = catalog.filter(
      (p) => p.id !== selectedProduct.id && p.categoryId !== selectedProduct.categoryId
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [selectedProduct]);

  const navigateToPath = (nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
  };

  // Smooth section navigation (exits about/checkout/admin view if active)
  const handleNavigateSection = (sectionId: string) => {
    if (currentView !== 'store') {
      if (currentView === 'admin') {
        navigateToPath('/');
      }
      setCurrentView('store');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenAbout = () => {
    if (currentView === 'admin') {
      navigateToPath('/');
    }
    setCurrentView('about');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminDashboard = () => {
    navigateToPath('/admin');
    setCurrentView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitAdmin = () => {
    navigateToPath('/');
    setCurrentView('store');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (categoryId: string) => {
    setActiveCategory(categoryId);
    handleNavigateSection('store');
  };

  const handleSearchSubmit = () => {
    handleNavigateSection('store');
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  const handleAddToCart = (product: Product, variantId: string, quantity: number) => {
    const variant =
      product.variants.find((v) => v.id === variantId) ?? product.variants[0];
    if (!variant) return;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.variantId === variant.id);
      if (existing) {
        return prev.map((item) =>
          item.variantId === variant.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          variantId: variant.id,
          sku: product.sku,
          lotNumber: product.lotNumber,
          name: product.name,
          categoryName: product.categoryName,
          variantLabel: variant.label,
          unitPrice: variant.price,
          quantity,
          image: product.image,
          imageBg: product.imageBg,
        },
      ];
    });

    setLiveAnnouncement(`Added ${quantity} × ${product.name} (${variant.label}) to cart.`);
  };

  const handleUpdateQuantity = (variantId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.variantId === variantId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (variantId: string) => {
    setCartItems((prev) => {
      const target = prev.find((item) => item.variantId === variantId);
      if (target) {
        setLiveAnnouncement(`Removed ${target.name} from cart.`);
      }
      return prev.filter((item) => item.variantId !== variantId);
    });
  };

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setCurrentView('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOrderComplete = () => {
    setCartItems([]);
    setLiveAnnouncement('Order recorded. Your cart has been cleared.');
  };

  const userLabel = user
    ? profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Account'
    : 'Account';

  if (currentView === 'admin') {
    return (
      <>
        <AdminDashboard
          brandName={effectiveBrandName}
          onExitAdmin={handleExitAdmin}
          onOpenLogin={() => setIsAuthOpen(true)}
        />
        <AuthModal
          isOpen={isAuthOpen}
          selectedCountry={selectedCountry}
          onCountryChange={setSelectedCountry}
          onClose={() => setIsAuthOpen(false)}
          onOpenAdminDashboard={handleOpenAdminDashboard}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#050B14] text-slate-200">
      <div className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-[#1673D6] focus:text-white focus:text-xs focus:font-semibold focus:shadow-xl"
      >
        Skip to main content
      </a>

      {/* 1. Top Announcement Bar */}
      {showAnnouncementBar && (
        <AnnouncementBar
          shippingFee={STORE_CONFIG.shippingFee}
          freeThreshold={STORE_CONFIG.freeShippingThreshold}
          onOpenPolicy={setActivePolicy}
        />
      )}

      {/* 2. Sticky White Header */}
      <Navbar
        brandName={effectiveBrandName}
        activeView={currentView}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        cartCount={cartCount}
        cartTotal={subtotal}
        userLabel={userLabel}
        onOpenAccount={() => setIsAuthOpen(true)}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAbout={handleOpenAbout}
        onNavigateSection={handleNavigateSection}
      />

      {/* Main Content Area: Storefront, About, or Checkout */}
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {currentView === 'checkout' ? (
          <CheckoutView
            items={cartItems}
            subtotal={subtotal}
            shippingFee={shippingFee}
            total={total}
            selectedCountry={selectedCountry}
            btcReceiverAddress={effectiveBtcReceiverAddress}
            bankTransferDetails={effectiveBankTransferDetails}
            onCountryChange={setSelectedCountry}
            onBackToStore={() => {
              setCurrentView('store');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOrderComplete={handleOrderComplete}
          />
        ) : currentView === 'about' ? (
          <AboutPage
            brandName={effectiveBrandName}
            products={PRODUCTS as Product[]}
            contact={effectiveContact}
            onBackToStore={() => {
              setCurrentView('store');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onNavigateSection={handleNavigateSection}
            onSelectProduct={setSelectedProduct}
          />
        ) : (
          <>
            {/* 3. Hero Section */}
            <Hero
              productCount={PRODUCTS.length}
              onExploreStore={() => handleNavigateSection('store')}
              onViewCertificates={() => handleNavigateSection('certificates')}
            />

            {/* 4. Browse by Category Grid */}
            <CategoryGrid
              categories={CATEGORIES}
              activeCategory={activeCategory}
              onSelectCategory={handleSelectCategory}
            />

            {/* 5. 5-Column Desktop / 2-Column Mobile Product Catalog Grid */}
            <ProductGrid
              products={filteredProducts}
              categories={CATEGORIES}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onSelectProduct={setSelectedProduct}
              onResetFilters={handleResetFilters}
            />

            {/* 6. Our Story & Batch Certificates */}
            <StoryAndCertificates certificates={CERTIFICATES} />

            {/* 7. Customer Testimonials */}
            <TestimonialsSection testimonials={TESTIMONIALS} />
          </>
        )}
      </main>

      {/* 8. Footer (Payment Options + Contact + Policies + Socials) */}
      <Footer
        brandName={effectiveBrandName}
        contact={effectiveContact}
        bankTransferEnabled={Boolean(effectiveBankTransferDetails)}
        onOpenPolicy={setActivePolicy}
        onOpenAbout={handleOpenAbout}
        onNavigateSection={handleNavigateSection}
      />

      {/* 9. Product Variant Detail Modal */}
      <ProductModal
        product={selectedProduct}
        relatedProducts={relatedProducts}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onSelectRelatedProduct={setSelectedProduct}
      />

      {/* 10. Slide-out Shopping Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        subtotal={subtotal}
        shippingFee={shippingFee}
        freeThreshold={STORE_CONFIG.freeShippingThreshold}
        total={total}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={handleProceedToCheckout}
      />

      {/* 11. Customer Account & Support Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        selectedCountry={selectedCountry}
        onCountryChange={setSelectedCountry}
        onClose={() => setIsAuthOpen(false)}
        onOpenAdminDashboard={handleOpenAdminDashboard}
      />

      {/* 12. Policy Modal */}
      <PolicyModal
        policy={activePolicy}
        shippingFee={STORE_CONFIG.shippingFee}
        freeThreshold={STORE_CONFIG.freeShippingThreshold}
        contactEmail={effectiveContact.email}
        onClose={() => setActivePolicy(null)}
      />

      {/* 13. Dismissible Cookie Banner */}
      <CookieBanner onOpenPrivacy={setActivePolicy} />

      {/* 14. Floating Telegram Customer Support */}
      <TelegramSupportButton />

      {/* 15. Multi-Turn Gemini Research & Storefront Assistant */}
      <GeminiChatWidget />
    </div>
  );
}
