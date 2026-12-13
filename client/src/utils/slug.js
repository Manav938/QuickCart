export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function categoryFromSlug(categories, slug) {
  return (categories || []).find((category) => slugify(category.name || category) === slug) || null;
}
