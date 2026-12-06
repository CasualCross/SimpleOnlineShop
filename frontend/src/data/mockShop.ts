import type { Category, Product } from "../types/shop";

export const MOCK_CATEGORIES: Category[] = [
  { id: 1, name: "Electronics", slug: "electronics", sortOrder: 1 },
  { id: 2, name: "Books", slug: "books", sortOrder: 2 },
  { id: 3, name: "Clothing", slug: "clothing", sortOrder: 3 },
  { id: 4, name: "Home & Desk", slug: "home-desk", sortOrder: 4 },
  { id: 99, name: "Other", slug: "other", sortOrder: 999 },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    sellerId: "user-1",
    sellerName: "Alex Rivera",
    categoryId: 1,
    categoryName: "Electronics",
    title: "Mechanical Keychron Keyboard",
    description:
      "Compact wireless mechanical keyboard with tactile switches and hot-swappable keycaps.",
    priceUsd: 79.99,
    stockQuantity: 6,
    mainImageUrl:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
    galleryImages: [
      {
        id: "img-1a",
        imageUrl:
          "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=800&q=80",
        displayOrder: 1,
      },
    ],
    createdAt: "2026-12-01T10:00:00Z",
  },
  {
    id: "prod-2",
    sellerId: "user-2",
    sellerName: "Samira Chen",
    categoryId: 2,
    categoryName: "Books",
    title: "Designing Data-Intensive Applications",
    description:
      "Classic software engineering book covering distributed systems, storage engines, and reliability.",
    priceUsd: 34.5,
    stockQuantity: 10,
    mainImageUrl:
      "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=80",
    galleryImages: [],
    createdAt: "2026-12-02T12:00:00Z",
  },
  {
    id: "prod-3",
    sellerId: "user-1",
    sellerName: "Alex Rivera",
    categoryId: 3,
    categoryName: "Clothing",
    title: "Heavyweight Cotton Hoodie",
    description:
      "Relaxed-fit pullover hoodie made from 420gsm brushed cotton fleece.",
    priceUsd: 49.0,
    stockQuantity: 4,
    mainImageUrl:
      "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80",
    galleryImages: [],
    createdAt: "2026-12-03T15:30:00Z",
  },
  {
    id: "prod-4",
    sellerId: "user-3",
    sellerName: "Jordan Patel",
    categoryId: 99,
    categoryName: "Other",
    title: "Brass Pocket Compass",
    description:
      "Engraved vintage-style compass that doesn't fit standard tech or apparel shelves.",
    priceUsd: 24.0,
    stockQuantity: 8,
    mainImageUrl:
      "https://images.unsplash.com/photo-1508873696983-2dfd5898f08b?auto=format&fit=crop&w=800&q=80",
    galleryImages: [],
    createdAt: "2026-12-04T09:15:00Z",
  },
];
