import { ProductCard } from './ProductCard.jsx';

export function ProductGrid({ products, wishedIds, onWish }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard
          key={product._id}
          product={product}
          wished={wishedIds ? wishedIds.has(product._id) : undefined}
          onWish={onWish}
        />
      ))}
    </div>
  );
}
