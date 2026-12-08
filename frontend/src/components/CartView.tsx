import { useState, type FormEvent } from "react";
import type { CartItem, CreateOrderPayload, Product } from "../types/shop";

interface CartViewProps {
  items: CartItem[];
  onBackToCatalog: () => void;
  onOpenDetails: (product: Product) => void;
  onUpdateQuantity: (productId: string, nextQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onPlaceOrder: (payload: CreateOrderPayload) => Promise<void>;
}

export function CartView({
  items,
  onBackToCatalog,
  onOpenDetails,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder,
}: CartViewProps) {
  const [shippingAddress, setShippingAddress] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalUsd = items.reduce(
    (sum, item) => sum + item.product.priceUsd * item.quantity,
    0
  );

  const handleBuySubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      setFormError("Your cart is empty.");
      return;
    }

    const trimmedAddress = shippingAddress.trim();
    if (!trimmedAddress) {
      setFormError("Please enter a shipping address before placing your order.");
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await onPlaceOrder({
        shippingAddress: trimmedAddress,
        paymentMethod: "Simulated",
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      });
      setShippingAddress("");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to place order."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Shopping cart">
      <div className="cart-page-header">
        <h2 className="cart-page-title">Your Shopping Cart ({totalCount})</h2>
        <button type="button" className="btn" onClick={onBackToCatalog}>
          &larr; Continue Shopping
        </button>
      </div>

      {items.length === 0 ? (
        <div className="cart-empty-box">
          <p>Your cart is currently empty.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onBackToCatalog}
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items-list">
            {items.map(({ product, quantity }) => (
              <article key={product.id} className="cart-item-row">
                <img
                  src={product.mainImageUrl}
                  alt={product.title}
                  className="cart-item-thumb"
                  onClick={() => onOpenDetails(product)}
                />

                <div className="cart-item-info">
                  <span className="product-category">
                    {product.categoryName}
                  </span>
                  <h3 className="cart-item-title">{product.title}</h3>
                  <p className="cart-item-unit-price">
                    ${product.priceUsd.toFixed(2)} each · In stock:{" "}
                    {product.stockQuantity}
                  </p>
                </div>

                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onOpenDetails(product)}
                  >
                    Details
                  </button>

                  <div className="qty-stepper">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label={`Decrease quantity of ${product.title}`}
                      onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                    >
                      -
                    </button>
                    <span className="qty-value">{quantity}</span>
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label={`Increase quantity of ${product.title}`}
                      disabled={quantity >= product.stockQuantity}
                      onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                    >
                      +
                    </button>
                  </div>

                  <span className="cart-item-subtotal">
                    ${(product.priceUsd * quantity).toFixed(2)}
                  </span>

                  <button
                    type="button"
                    className="btn btn-danger-link"
                    onClick={() => onRemoveItem(product.id)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>

          <form className="checkout-card" onSubmit={handleBuySubmit}>
            <h3 className="checkout-title">Order Summary</h3>

            <div className="checkout-summary-row">
              <span>Items ({totalCount})</span>
              <span>${totalUsd.toFixed(2)}</span>
            </div>
            <div className="checkout-summary-row">
              <span>Payment</span>
              <span>No payment required yet</span>
            </div>
            <div className="checkout-total-row">
              <span>Total</span>
              <span>${totalUsd.toFixed(2)}</span>
            </div>

            <div className="checkout-field">
              <label htmlFor="shipping-address" className="checkout-label">
                Shipping Address
              </label>
              <textarea
                id="shipping-address"
                className="checkout-textarea"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Street, city, postal code..."
                disabled={submitting}
              />
            </div>

            {formError && <p className="checkout-error">{formError}</p>}

            <button
              type="submit"
              className="btn btn-primary checkout-buy-btn"
              disabled={submitting}
            >
              {submitting ? "Placing Order..." : "Place Order"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
