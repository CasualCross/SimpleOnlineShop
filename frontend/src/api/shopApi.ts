import { apiFetch } from "./authApi";
import type {
  Category,
  CreateOrderPayload,
  CreateProductPayload,
  Order,
  PagedProductsResponse,
  Product,
} from "../types/shop";

export function fetchCategories(): Promise<Category[]> {
  return apiFetch<Category[]>("/api/categories");
}

export interface ProductQueryParams {
  search?: string;
  categoryIds?: number[];
  page?: number;
  pageSize?: number;
}

export function fetchProducts(
  params: ProductQueryParams = {}
): Promise<PagedProductsResponse> {
  const query = new URLSearchParams();

  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }

  if (params.categoryIds && params.categoryIds.length > 0) {
    for (const id of params.categoryIds) {
      query.append("categoryIds", String(id));
    }
  }

  if (params.page && params.page > 0) {
    query.set("page", String(params.page));
  }

  if (params.pageSize && params.pageSize > 0) {
    query.set("pageSize", String(params.pageSize));
  }

  const qs = query.toString();
  return apiFetch<PagedProductsResponse>(`/api/products${qs ? `?${qs}` : ""}`);
}

export function createProduct(payload: CreateProductPayload): Promise<Product> {
  return apiFetch<Product>("/api/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  productId: string,
  payload: CreateProductPayload
): Promise<Product> {
  return apiFetch<Product>(`/api/products/${productId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function deleteProduct(productId: string): Promise<void> {
  return apiFetch<void>(`/api/products/${productId}`, {
    method: "DELETE",
  });
}

export function createOrder(payload: CreateOrderPayload): Promise<Order> {
  return apiFetch<Order>("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchMyOrders(): Promise<Order[]> {
  return apiFetch<Order[]>("/api/orders/my");
}
