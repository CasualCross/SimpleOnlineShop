export interface Category {
  id: number;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface ProductImage {
  id: string;
  imageUrl: string;
  displayOrder: number;
}

export interface Product {
  id: string;
  sellerId: string;
  sellerName: string;
  categoryId: number;
  categoryName: string;
  title: string;
  description: string;
  priceUsd: number;
  stockQuantity: number;
  mainImageUrl: string;
  galleryImages: ProductImage[];
  createdAt: string;
}

export interface PagedProductsResponse {
  items: Product[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CreateProductPayload {
  title: string;
  description: string;
  priceUsd: number;
  stockQuantity: number;
  categoryId: number;
  mainImageUrl: string;
  galleryImageUrls: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CreateOrderPayload {
  shippingAddress: string;
  paymentMethod: "Simulated";
  items: {
    productId: string;
    quantity: number;
  }[];
}

export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  mainImageUrl: string;
  quantity: number;
  unitPriceUsd: number;
}

export interface Order {
  id: string;
  buyerId: string;
  totalUsd: number;
  status: string;
  paymentMethod: string;
  shippingAddress: string;
  createdAt: string;
  items: OrderItem[];
}
