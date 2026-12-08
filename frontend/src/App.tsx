import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  clearAuthSession,
  fetchCurrentUser,
  getAuthToken,
  getStoredUser,
  type AuthResponse,
  type AuthUser,
} from "./api/authApi";
import {
  createOrder,
  deleteProduct,
  fetchCategories,
  fetchMyOrders,
  fetchProducts,
} from "./api/shopApi";
import { AuthModal } from "./components/AuthModal";
import { CartView } from "./components/CartView";
import { OrdersView } from "./components/OrdersView";
import { ProductFormModal } from "./components/ProductFormModal";
import { MOCK_CATEGORIES } from "./data/mockShop";
import type {
  CartItem,
  Category,
  CreateOrderPayload,
  Order,
  Product,
} from "./types/shop";
import "./styles/shop.css";

const CART_STORAGE_KEY = "simple_online_shop_cart_v1";
const PAGE_SIZE = 15;

type ActiveView = "catalog" | "cart" | "orders";

type PendingAction =
  | { type: "add"; product: Product }
  | { type: "openCart" }
  | { type: "openSell" }
  | { type: "openOrders" }
  | null;

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("catalog");
  const [categories, setCategories] = useState<Category[]>(MOCK_CATEGORIES);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [catalogVersion, setCatalogVersion] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageDraft, setPageDraft] = useState<string | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeGalleryUrl, setActiveGalleryUrl] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() =>
    getStoredUser()
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  const isLoggedIn = currentUser !== null;

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues in restricted browser modes
    }
  }, [cart]);

  const handleAuthExpired = useCallback(() => {
    clearAuthSession();
    setCurrentUser(null);
    setOrders([]);
    setAuthNotice("Your session expired. Please sign in again.");
    setIsAuthModalOpen(true);
  }, []);

  // Validate stored JWT token on initial mount
  useEffect(() => {
    if (!getAuthToken()) return;

    let cancelled = false;
    fetchCurrentUser()
      .then((user) => {
        if (!cancelled) {
          setCurrentUser(user);
        }
      })
      .catch((err) => {
        if (!cancelled && err instanceof ApiError && err.status === 401) {
          clearAuthSession();
          setCurrentUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load categories from backend
  useEffect(() => {
    let cancelled = false;
    fetchCategories()
      .then((list) => {
        if (!cancelled && list.length > 0) {
          setCategories(list);
        }
      })
      .catch(() => {
        // Keep fallback categories if backend is unreachable on initial paint
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load products from backend with search, category filter, and pagination
  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      setProductsLoading(true);
      setProductsError(null);

      try {
        const res = await fetchProducts({
          search: searchQuery,
          categoryIds: selectedCategoryIds,
          page: currentPage,
          pageSize: PAGE_SIZE,
        });

        if (cancelled) return;

        setProducts(res.items);
        setTotalCount(res.totalCount);
        setTotalPages(Math.max(1, res.totalPages));

        if (res.page > Math.max(1, res.totalPages)) {
          setCurrentPage(Math.max(1, res.totalPages));
        }
      } catch (err) {
        if (!cancelled) {
          setProductsError(
            err instanceof Error ? err.message : "Failed to load products."
          );
        }
      } finally {
        if (!cancelled) {
          setProductsLoading(false);
        }
      }
    }, searchQuery ? 200 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, selectedCategoryIds, currentPage, catalogVersion]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const list = await fetchMyOrders();
      setOrders(list);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleAuthExpired();
        return;
      }
      setOrdersError(
        err instanceof Error ? err.message : "Failed to load orders."
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [handleAuthExpired]);

  const isAllSelected = selectedCategoryIds.length === 0;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const goToPage = (targetPage: number) => {
    const clamped = Math.min(Math.max(1, targetPage), totalPages);
    setCurrentPage(clamped);
    setPageDraft(null);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
    setPageDraft(null);
  };

  const toggleAllCategories = () => {
    setSelectedCategoryIds([]);
    setCurrentPage(1);
    setPageDraft(null);
  };

  const toggleCategory = (categoryId: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
    setCurrentPage(1);
    setPageDraft(null);
  };

  const commitPageInput = () => {
    if (pageDraft === null) return;
    const parsed = Number.parseInt(pageDraft.trim(), 10);
    setPageDraft(null);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed);
    }
  };

  const openDetailView = (product: Product) => {
    setSelectedProduct(product);
    setActiveGalleryUrl(product.mainImageUrl);
    setAuthNotice(null);
  };

  const addItemToCartState = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + 1, product.stockQuantity);
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, product, quantity: nextQty }
            : item
        );
      }
      if (product.stockQuantity < 1) return prev;
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleAddToCart = (product: Product) => {
    if (!isLoggedIn) {
      setPendingAction({ type: "add", product });
      setAuthNotice("Sign in to add items to your cart.");
      setIsAuthModalOpen(true);
      return;
    }

    setAuthNotice(null);
    setStatusBanner(null);
    addItemToCartState(product);
  };

  const handleOpenCart = () => {
    if (!isLoggedIn) {
      setPendingAction({ type: "openCart" });
      setAuthNotice("Sign in to view and manage your shopping cart.");
      setIsAuthModalOpen(true);
      return;
    }

    setAuthNotice(null);
    setActiveView("cart");
  };

  const handleOpenOrders = () => {
    if (!isLoggedIn) {
      setPendingAction({ type: "openOrders" });
      setAuthNotice("Sign in to view your order history.");
      setIsAuthModalOpen(true);
      return;
    }

    setAuthNotice(null);
    setActiveView("orders");
    void loadOrders();
  };

  const handleOpenAddItem = () => {
    if (!isLoggedIn) {
      setPendingAction({ type: "openSell" });
      setAuthNotice("Sign in to add your own item to the shop.");
      setIsAuthModalOpen(true);
      return;
    }

    setAuthNotice(null);
    setEditingProduct(null);
    setIsProductModalOpen(true);
  };

  const handleAuthSuccess = (auth: AuthResponse) => {
    setCurrentUser({
      userId: auth.userId,
      displayName: auth.displayName,
      email: auth.email,
      role: auth.role,
    });
    setAuthNotice(null);

    const action = pendingAction;
    setPendingAction(null);

    if (action?.type === "add") {
      addItemToCartState(action.product);
    } else if (action?.type === "openCart") {
      setActiveView("cart");
    } else if (action?.type === "openSell") {
      setEditingProduct(null);
      setIsProductModalOpen(true);
    } else if (action?.type === "openOrders") {
      setActiveView("orders");
      void loadOrders();
    }
  };

  const handleSignOut = () => {
    clearAuthSession();
    setCurrentUser(null);
    setPendingAction(null);
    setOrders([]);
    setActiveView("catalog");
  };

  const handleUpdateCartQuantity = (productId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }

    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.min(nextQuantity, item.product.stockQuantity),
            }
          : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handlePlaceOrder = async (payload: CreateOrderPayload) => {
    try {
      const order = await createOrder(payload);
      setCart([]);
      setCatalogVersion((v) => v + 1);
      setActiveView("orders");
      setStatusBanner(
        `Order #${order.id.slice(0, 8)} placed ($${order.totalUsd.toFixed(
          2
        )})! Shipping to: ${order.shippingAddress}.`
      );
      void loadOrders();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleAuthExpired();
        throw new Error("Please sign in again to place your order.");
      }
      throw err;
    }
  };

  const handleProductSaved = (saved: Product, mode: "create" | "edit") => {
    setCatalogVersion((v) => v + 1);
    if (mode === "edit") {
      setSelectedProduct(saved);
      setActiveGalleryUrl(saved.mainImageUrl);
      setStatusBanner(`Updated "${saved.title}".`);
    } else {
      setCurrentPage(1);
      setActiveView("catalog");
      setStatusBanner(`Listed "${saved.title}" for $${saved.priceUsd.toFixed(2)}.`);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
      setSelectedProduct(null);
      setCart((prev) => prev.filter((item) => item.product.id !== product.id));
      setCatalogVersion((v) => v + 1);
      setStatusBanner(`Removed "${product.title}" from the catalog.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleAuthExpired();
        return;
      }
      setProductsError(
        err instanceof Error ? err.message : "Failed to delete product."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalCartUsd = cart.reduce(
    (sum, item) => sum + item.product.priceUsd * item.quantity,
    0
  );

  const galleryList = selectedProduct
    ? [
        selectedProduct.mainImageUrl,
        ...selectedProduct.galleryImages.map((g) => g.imageUrl),
      ]
    : [];

  const isOwnSelectedProduct =
    selectedProduct !== null &&
    currentUser !== null &&
    selectedProduct.sellerId === currentUser.userId;

  return (
    <div className="shop-container">
      <header className="shop-header">
        <div>
          <h1 className="shop-title">Simple Online Shop</h1>
          <p className="shop-subtitle">
            Browse freely — sign in to add items to your cart, place orders, or
            sell your own items.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className={`btn ${activeView === "catalog" ? "btn-active-tab" : ""}`}
            onClick={() => setActiveView("catalog")}
          >
            Catalog
          </button>

          <button
            type="button"
            className={`btn ${activeView === "cart" ? "btn-active-tab" : ""}`}
            onClick={handleOpenCart}
          >
            Cart: {totalCartItems} (${totalCartUsd.toFixed(2)})
          </button>

          <button
            type="button"
            className={`btn ${activeView === "orders" ? "btn-active-tab" : ""}`}
            onClick={handleOpenOrders}
          >
            Orders
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenAddItem}
          >
            + Add Item
          </button>

          {currentUser ? (
            <button type="button" className="btn" onClick={handleSignOut}>
              {currentUser.displayName} (Sign out)
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => setIsAuthModalOpen(true)}
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      {!isLoggedIn && authNotice && (
        <div className="auth-banner">
          <span>{authNotice}</span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsAuthModalOpen(true)}
          >
            Sign in now
          </button>
        </div>
      )}

      {statusBanner && <div className="success-banner">{statusBanner}</div>}

      {activeView === "catalog" ? (
        <>
          <section className="filter-panel">
            <input
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search products by name or description..."
            />

            <div className="category-list">
              <label className="category-option category-all">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleAllCategories}
                />
                All
              </label>

              {categories.map((category) => (
                <label key={category.id} className="category-option">
                  <input
                    type="checkbox"
                    checked={selectedCategoryIds.includes(category.id)}
                    onChange={() => toggleCategory(category.id)}
                  />
                  {category.name}
                </label>
              ))}
            </div>
          </section>

          {productsError ? (
            <div className="cart-empty-box">
              <p className="checkout-error">{productsError}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCatalogVersion((v) => v + 1)}
              >
                Retry
              </button>
            </div>
          ) : productsLoading ? (
            <div className="cart-empty-box">
              <p>Loading products...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="cart-empty-box">
              <p>No products found yet.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenAddItem}
              >
                + List the first item
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <article key={product.id} className="product-card">
                  <div
                    className="product-card-trigger"
                    onClick={() => openDetailView(product)}
                  >
                    <img
                      src={product.mainImageUrl}
                      alt={product.title}
                      className="product-card-image"
                    />
                    <div className="product-card-body">
                      <span className="product-category">
                        {product.categoryName}
                      </span>
                      <h2 className="product-title">{product.title}</h2>
                      <p className="product-price">
                        ${product.priceUsd.toFixed(2)}
                      </p>
                      <small className="product-stock">
                        In stock: {product.stockQuantity}
                      </small>
                    </div>
                  </div>

                  <div className="product-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary card-add-btn"
                      onClick={() => handleAddToCart(product)}
                      disabled={product.stockQuantity < 1}
                    >
                      {product.stockQuantity < 1
                        ? "Out of Stock"
                        : "Add to Cart"}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openDetailView(product)}
                    >
                      Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {totalCount > 0 && (
            <nav className="pagination-nav" aria-label="Catalog pagination">
              <button
                type="button"
                className="btn page-step-btn"
                onClick={() => goToPage(safePage - 1)}
                disabled={safePage <= 1}
                aria-label="Previous page"
              >
                &lt;
              </button>

              <div className="page-jump-group">
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageDraft ?? String(safePage)}
                  aria-label="Page number"
                  className="page-number-input"
                  onChange={(e) => setPageDraft(e.target.value)}
                  onBlur={commitPageInput}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitPageInput();
                    }
                  }}
                />
                <span className="page-total-label">/ {totalPages}</span>
              </div>

              <button
                type="button"
                className="btn page-step-btn"
                onClick={() => goToPage(safePage + 1)}
                disabled={safePage >= totalPages}
                aria-label="Next page"
              >
                &gt;
              </button>
            </nav>
          )}
        </>
      ) : activeView === "cart" ? (
        <CartView
          items={cart}
          onBackToCatalog={() => setActiveView("catalog")}
          onOpenDetails={openDetailView}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartItem}
          onPlaceOrder={handlePlaceOrder}
        />
      ) : (
        <OrdersView
          orders={orders}
          loading={ordersLoading}
          error={ordersError}
          onBackToCatalog={() => setActiveView("catalog")}
          onRetry={() => void loadOrders()}
        />
      )}

      {selectedProduct && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedProduct(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedProduct.title}
        >
          <section className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top-bar">
              <span className="modal-meta">
                Category: {selectedProduct.categoryName} · Seller:{" "}
                {selectedProduct.sellerName}
              </span>
              <button
                type="button"
                className="btn modal-close-btn"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close detail view"
              >
                &times;
              </button>
            </div>

            <div className="modal-grid">
              <div>
                <img
                  src={activeGalleryUrl || selectedProduct.mainImageUrl}
                  alt={selectedProduct.title}
                  className="modal-main-image"
                />

                {galleryList.length > 1 && (
                  <div className="gallery-thumbs">
                    {galleryList.map((imgUrl, idx) => (
                      <img
                        key={`${imgUrl}-${idx}`}
                        src={imgUrl}
                        alt={`${selectedProduct.title} view ${idx + 1}`}
                        onClick={() => setActiveGalleryUrl(imgUrl)}
                        className={`gallery-thumb ${
                          activeGalleryUrl === imgUrl
                            ? "gallery-thumb--active"
                            : ""
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="modal-title">{selectedProduct.title}</h2>
                <p className="modal-price">
                  ${selectedProduct.priceUsd.toFixed(2)}
                </p>
                <p className="modal-stock">
                  Available stock: {selectedProduct.stockQuantity}
                </p>

                <h3>Description</h3>
                <p className="modal-description">
                  {selectedProduct.description}
                </p>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-primary modal-add-btn"
                    onClick={() => handleAddToCart(selectedProduct)}
                    disabled={selectedProduct.stockQuantity < 1}
                  >
                    {selectedProduct.stockQuantity < 1
                      ? "Out of Stock"
                      : "Add to Cart"}
                  </button>

                  {isOwnSelectedProduct && (
                    <>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingProduct(selectedProduct);
                          setIsProductModalOpen(true);
                        }}
                      >
                        Edit Item
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger-link"
                        disabled={deletingId === selectedProduct.id}
                        onClick={() => void handleDeleteProduct(selectedProduct)}
                      >
                        {deletingId === selectedProduct.id
                          ? "Removing..."
                          : "Remove Item"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAction(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      <ProductFormModal
        key={editingProduct?.id ?? (isProductModalOpen ? "new" : "closed")}
        isOpen={isProductModalOpen}
        categories={categories}
        editingProduct={editingProduct}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={handleProductSaved}
        onAuthExpired={handleAuthExpired}
      />
    </div>
  );
}
