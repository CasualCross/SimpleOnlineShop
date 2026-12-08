import { useState, type FormEvent } from "react";
import { ApiError } from "../api/authApi";
import { createProduct, updateProduct } from "../api/shopApi";
import type { Category, Product } from "../types/shop";

interface ProductFormModalProps {
  isOpen: boolean;
  categories: Category[];
  editingProduct: Product | null;
  onClose: () => void;
  onSaved: (product: Product, mode: "create" | "edit") => void;
  onAuthExpired: () => void;
}

export function ProductFormModal({
  isOpen,
  categories,
  editingProduct,
  onClose,
  onSaved,
  onAuthExpired,
}: ProductFormModalProps) {
  const defaultCategoryId =
    editingProduct?.categoryId ?? categories[0]?.id ?? 99;

  const [title, setTitle] = useState(editingProduct?.title ?? "");
  const [categoryId, setCategoryId] = useState<number>(defaultCategoryId);
  const [priceInput, setPriceInput] = useState(
    editingProduct ? String(editingProduct.priceUsd) : ""
  );
  const [stockInput, setStockInput] = useState(
    editingProduct ? String(editingProduct.stockQuantity) : "1"
  );
  const [description, setDescription] = useState(
    editingProduct?.description ?? ""
  );
  const [mainImageUrl, setMainImageUrl] = useState(
    editingProduct?.mainImageUrl ?? ""
  );
  const [galleryText, setGalleryText] = useState(
    editingProduct
      ? editingProduct.galleryImages.map((g) => g.imageUrl).join("\n")
      : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const isEdit = editingProduct !== null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedMainUrl = mainImageUrl.trim();
    const parsedPrice = Number.parseFloat(priceInput);
    const parsedStock = Number.parseInt(stockInput, 10);

    if (!trimmedTitle) {
      setError("Product title is required.");
      return;
    }

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Price must be greater than $0.00.");
      return;
    }

    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError("Stock quantity must be 0 or greater.");
      return;
    }

    if (!trimmedDescription) {
      setError("Description is required.");
      return;
    }

    if (!/^https?:\/\/\S+/i.test(trimmedMainUrl)) {
      setError("Main image URL must start with http:// or https://.");
      return;
    }

    const galleryImageUrls = galleryText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    for (const url of galleryImageUrls) {
      if (!/^https?:\/\/\S+/i.test(url)) {
        setError(`Gallery image URL must start with http:// or https:// (${url}).`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        title: trimmedTitle,
        description: trimmedDescription,
        priceUsd: Math.round(parsedPrice * 100) / 100,
        stockQuantity: parsedStock,
        categoryId,
        mainImageUrl: trimmedMainUrl,
        galleryImageUrls,
      };

      const saved = isEdit
        ? await updateProduct(editingProduct.id, payload)
        : await createProduct(payload);

      onSaved(saved, isEdit ? "edit" : "create");
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAuthExpired();
        onClose();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? "Edit listing" : "Add new item"}
    >
      <section className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-top-bar">
          <h2 className="modal-title">
            {isEdit ? "Edit Your Item" : "List a New Item"}
          </h2>
          <button
            type="button"
            className="btn modal-close-btn"
            onClick={onClose}
            aria-label="Close item form"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="product-title">Title</label>
            <input
              id="product-title"
              type="text"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Mechanical Keychron Keyboard"
            />
          </div>

          <div className="form-row-grid">
            <div className="form-field">
              <label htmlFor="product-category">Category</label>
              <select
                id="product-category"
                value={categoryId}
                onChange={(e) => setCategoryId(Number(e.target.value))}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="product-price">Price (USD)</label>
              <input
                id="product-price"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="29.99"
              />
            </div>

            <div className="form-field">
              <label htmlFor="product-stock">Stock Quantity</label>
              <input
                id="product-stock"
                type="number"
                required
                min="0"
                step="1"
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
                placeholder="10"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="product-description">Description</label>
            <textarea
              id="product-description"
              className="form-textarea"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe condition, specs, size, or anything buyers should know..."
            />
          </div>

          <div className="form-field">
            <label htmlFor="product-main-image">Main Image URL</label>
            <input
              id="product-main-image"
              type="url"
              required
              value={mainImageUrl}
              onChange={(e) => setMainImageUrl(e.target.value)}
              placeholder="https://example.com/product.jpg"
            />
          </div>

          <div className="form-field">
            <label htmlFor="product-gallery">
              Extra Gallery Image URLs (optional, one per line)
            </label>
            <textarea
              id="product-gallery"
              className="form-textarea"
              value={galleryText}
              onChange={(e) => setGalleryText(e.target.value)}
              placeholder={"https://example.com/side-view.jpg\nhttps://example.com/detail.jpg"}
            />
          </div>

          {error && <p className="auth-error">{error}</p>}

          <div className="modal-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? "Saving..."
                : isEdit
                ? "Save Changes"
                : "Publish Item"}
            </button>

            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
