import { useEffect, useMemo, useState } from "react";
import { CartView } from "./components/CartView";
import { MOCK_CATEGORIES, MOCK_PRODUCTS } from "./data/mockShop";
import type { CartItem, CreateOrderPayload, Product } from "./types/shop";
import "./styles/shop.css";

const CART_STORAGE_KEY = "simple_online_shop_cart_v1";
const PAGE_SIZE = 15;

type ActiveView = "catalog" | "cart";

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("catalog");
  const [products, setProducts] = useState<Product[]>(MOCK_PRODUCTS);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeGalleryUrl, setActiveGalleryUrl] = useState<string>("");

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    { type: "add"; product: Product } | { type: "openCart" } | null
  >(null);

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

  const isAllSelected = selectedCategoryIds.length === 0;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return products.filter((product) => {
      const matchesCategory =
        isAllSelected || selectedCategoryIds.includes(product.categoryId);

      const matchesSearch =
        q.length === 0 ||
        product.title.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });
  }, [products, searchQuery, selectedCategoryIds, isAllSelected]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));

  const goToPage = (targetPage: number) => {
    const clamped = Math.min(Math.max(1, targetPage), totalPages);
    setCurrentPage(clamped);
    setPageInput(String(clamped));
  };

  useEffect(() => {
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    if (safePage !== currentPage) {
      setCurrentPage(safePage);
    }
    setPageInput(String(safePage));
  }, [currentPage, totalPages]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
    setPageInput("1");
  };

  const toggleAllCategories = () => {
    setSelectedCategoryIds([]);
    setCurrentPage(1);
    setPageInput("1");
  };

  const toggleCategory = (categoryId: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
    setCurrentPage(1);
    setPageInput("1");
  };

  const commitPageInput = () => {
    const parsed = Number.parseInt(pageInput.trim(), 10);
    if (Number.isNaN(parsed)) {
      setPageInput(String(currentPage));
      return;
    }
    goToPage(parsed);
  };

  const paginatedProducts = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredProducts.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredProducts, currentPage]);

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
          item.product.id === product.id ? { ...item, quantity: nextQty } : item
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
      return;
    }

    setAuthNotice(null);
    setOrderNotice(null);
    addItemToCartState(product);
  };

  const handleOpenCart = () => {
    if (!isLoggedIn) {
      setPendingAction({ type: "openCart" });
      setAuthNotice("Sign in to view and manage your shopping cart.");
      return;
    }

    setAuthNotice(null);
    setActiveView("cart");
  };

  const handleSimulatedLogin = () => {
    setIsLoggedIn(true);
    setAuthNotice(null);

    if (pendingAction?.type === "add") {
      addItemToCartState(pendingAction.product);
    } else if (pendingAction?.type === "openCart") {
      setActiveView("cart");
    }
    setPendingAction(null);
  };

  const handleSignOut = () => {
    setIsLoggedIn(false);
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

  const handleCompleteSimulatedOrder = (payload: CreateOrderPayload) => {
    const qtyByProductId = new Map(
      payload.items.map((item) => [item.productId, item.quantity])
    );

    setProducts((prev) =>
      prev.map((product) => {
        const bought = qtyByProductId.get(product.id) ?? 0;
        return bought > 0
          ? { ...product, stockQuantity: Math.max(0, product.stockQuantity - bought) }
          : product;
      })
    );

    setCart([]);
    setActiveView("catalog");
    setOrderNotice(
      `Simulated order placed! Shipping to: ${payload.shippingAddress}.`
    );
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

  return (
    <div className="shop-container">
      <header className="shop-header">
        <div>
          <h1 className="shop-title">Simple Online Shop</h1>
          <p className="shop-subtitle">
            Browse freely — account required only to add to cart or post a product.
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

          {isLoggedIn ? (
            <button type="button" className="btn" onClick={handleSignOut}>
              Signed in (Sign out)
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleSimulatedLogin}>
              Sign in (Demo)
            </button>
          )}
        </div>
      </header>

      {!isLoggedIn && authNotice && (
        <div className="auth-banner">
          <span>{authNotice}</span>
          <button type="button" className="btn btn-primary" onClick={handleSimulatedLogin}>
            Sign in now
          </button>
        </div>
      )}

      {orderNotice && <div className="success-banner">{orderNotice}</div>}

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

              {MOCK_CATEGORIES.map((category) => (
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

          {paginatedProducts.length === 0 ? (
            <p>No matching products found.</p>
          ) : (
            <div className="product-grid">
              {paginatedProducts.map((product) => (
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
                      <span className="product-category">{product.categoryName}</span>
                      <h2 className="product-title">{product.title}</h2>
                      <p className="product-price">${product.priceUsd.toFixed(2)}</p>
                      <small className="product-stock">In stock: {product.stockQuantity}</small>
                    </div>
                  </div>

                  <div className="product-card-actions">
                    <button
                      type="button"
                      className="btn btn-primary card-add-btn"
                      onClick={() => handleAddToCart(product)}
                      disabled={product.stockQuantity < 1}
                    >
                      {product.stockQuantity < 1 ? "Out of Stock" : "Add to Cart"}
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

          {filteredProducts.length > 0 && (
            <nav className="pagination-nav" aria-label="Catalog pagination">
              <button
                type="button"
                className="btn page-step-btn"
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                aria-label="Previous page"
              >
                &lt;
              </button>

              <div className="page-jump-group">
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={pageInput}
                  aria-label="Page number"
                  className="page-number-input"
                  onChange={(e) => setPageInput(e.target.value)}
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
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                aria-label="Next page"
              >
                &gt;
              </button>
            </nav>
          )}
        </>
      ) : (
        <CartView
          items={cart}
          onBackToCatalog={() => setActiveView("catalog")}
          onOpenDetails={openDetailView}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveCartItem}
          onCompleteSimulatedOrder={handleCompleteSimulatedOrder}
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
                Category: {selectedProduct.categoryName} · Seller: {selectedProduct.sellerName}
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
                          activeGalleryUrl === imgUrl ? "gallery-thumb--active" : ""
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="modal-title">{selectedProduct.title}</h2>
                <p className="modal-price">${selectedProduct.priceUsd.toFixed(2)}</p>
                <p className="modal-stock">Available stock: {selectedProduct.stockQuantity}</p>

                <h3>Description</h3>
                <p className="modal-description">{selectedProduct.description}</p>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-primary modal-add-btn"
                    onClick={() => handleAddToCart(selectedProduct)}
                    disabled={selectedProduct.stockQuantity < 1}
                  >
                    {selectedProduct.stockQuantity < 1 ? "Out of Stock" : "Add to Cart"}
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
