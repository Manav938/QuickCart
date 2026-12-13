import { Link } from 'react-router-dom';
import { slugify } from '../utils/slug.js';

export function CategoryNav({ categories = [] }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar">
      {categories.map((category) => (
        <Link key={category.name} to={`/category/${slugify(category.name)}`} className="btn-line shrink-0">
          {category.name}
        </Link>
      ))}
    </div>
  );
}
