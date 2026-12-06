import { useEffect, useState } from "react";
import { apiGet } from "./api";

interface Product {
  id: number;
  name: string;
  price: number;
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<Product[]>("/api/products")
      .then(setProducts)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to load products");
      });
  }, []);

  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Simple Online Shop</h1>
      {error && <p style={{ color: "crimson" }}>Error: {error}</p>}
      <ul>
        {products.map((p) => (
          <li key={p.id}>
            {p.name} — ${p.price.toFixed(2)}
          </li>
        ))}
      </ul>
    </main>
  );
}
