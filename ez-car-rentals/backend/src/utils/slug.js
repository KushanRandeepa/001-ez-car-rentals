/**
 * Generates clean, SEO-friendly URL slugs from vehicle data.
 * Example: Toyota Axio 2020 -> toyota-axio-2020
 */
export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function buildVehicleSlug({ brand, model, year, id }) {
  const base = slugify([brand, model, year].filter(Boolean).join(' '));
  if (base) return base;
  return slugify(id || `vehicle-${Date.now()}`);
}
