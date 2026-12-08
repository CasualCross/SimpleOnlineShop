import type { Order } from "../types/shop";

interface OrdersViewProps {
  orders: Order[];
  loading: boolean;
  error: string | null;
  onBackToCatalog: () => void;
  onRetry: () => void;
}

export function OrdersView({
  orders,
  loading,
  error,
  onBackToCatalog,
  onRetry,
}: OrdersViewProps) {
  return (
    <section aria-label="My orders">
      <div className="cart-page-header">
        <h2 className="cart-page-title">Your Orders ({orders.length})</h2>
        <button type="button" className="btn" onClick={onBackToCatalog}>
          &larr; Back to Catalog
        </button>
      </div>

      {loading ? (
        <div className="cart-empty-box">
          <p>Loading your orders...</p>
        </div>
      ) : error ? (
        <div className="cart-empty-box">
          <p className="checkout-error">{error}</p>
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="cart-empty-box">
          <p>You haven&apos;t placed any orders yet.</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onBackToCatalog}
          >
            Browse Products
          </button>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article key={order.id} className="order-card">
              <div className="order-card-header">
                <div>
                  <span className="product-category">{order.status}</span>
                  <h3 className="order-card-id">
                    Order #{order.id.slice(0, 8)}
                  </h3>
                  <p className="order-card-meta">
                    Placed {new Date(order.createdAt).toLocaleString()} · Ship
                    to: {order.shippingAddress}
                  </p>
                </div>

                <div className="order-card-total">
                  ${order.totalUsd.toFixed(2)}
                </div>
              </div>

              <div className="order-items-list">
                {order.items.map((item) => (
                  <div key={item.id} className="order-item-line">
                    <span>
                      {item.productTitle} &times; {item.quantity}
                    </span>
                    <span>
                      ${(item.unitPriceUsd * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
