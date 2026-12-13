import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';

export function SearchBar({ initial = '', compact = false }) {
  const [value, setValue] = useState(initial);
  const navigate = useNavigate();

  function submit(event) {
    event.preventDefault();
    const query = value.trim();
    navigate(query ? `/shop?search=${encodeURIComponent(query)}` : '/shop');
  }

  return (
    <form onSubmit={submit} className={`flex border border-line bg-card ${compact ? '' : 'w-full'}`}>
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search apples, milk, rice…"
        aria-label="Search products"
        className="w-full bg-transparent px-3 py-2 text-sm outline-none"
      />
      <button type="submit" className="px-3 text-forest" aria-label="Search">
        <Search size={16} />
      </button>
    </form>
  );
}
