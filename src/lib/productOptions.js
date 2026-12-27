/**
 * Size/colour choices for a product page. Variants (size + colour + stock,
 * set in admin) are the source of truth; the product's plain Sizes/Colours
 * lists are used only when it has no variants.
 */

const uniq = (list) => [...new Set(list.filter((v) => v != null && String(v).trim() !== ''))];
const variantsOf = (p) => (Array.isArray(p?.variants) ? p.variants : []);

/** Small to large: "Pack of 2" before "Pack of 10", S before XL. Other text keeps its order. */
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL'];
function sortSizes(sizes) {
  const rank = (s) => {
    const letter = SIZE_ORDER.indexOf(String(s).trim().toUpperCase());
    if (letter >= 0) return letter;
    const n = String(s).match(/\d+(\.\d+)?/);
    return n ? 100 + Number(n[0]) : 10000;
  };
  return [...sizes].sort((a, b) => rank(a) - rank(b));
}

/** The API returns variants in no fixed order, so colours are listed A–Z. */
function sortColors(colors) {
  return [...colors].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

export function productOptions(p) {
  const variants = variantsOf(p);
  if (variants.length > 0) {
    return { sizes: sortSizes(uniq(variants.map((v) => v.size))), colors: sortColors(uniq(variants.map((v) => v.color))) };
  }
  return {
    sizes: sortSizes(uniq(Array.isArray(p?.sizes) ? p.sizes : [])),
    colors: uniq(Array.isArray(p?.colors) ? p.colors : []),
  };
}

/** True when the shopper must pick a size or colour before adding to cart. */
export function needsOptions(p) {
  const { sizes, colors } = productOptions(p);
  return sizes.length > 0 || colors.length > 0;
}

/** Variants matching the choices so far (blank = any). */
function matching(p, size, color) {
  return variantsOf(p).filter((v) => (!size || v.size === size) && (!color || v.color === color));
}

/** Units in stock for the chosen size/colour (blank = any). */
export function stockFor(p, size, color) {
  if (variantsOf(p).length === 0) return Number(p?.stock ?? 0);
  return matching(p, size, color).reduce((n, v) => n + Number(v.stock || 0), 0);
}

/** Whether `value` for `kind` ('size' | 'color') can be bought alongside the other choice. */
export function optionAvailable(p, kind, value, size, color) {
  if (variantsOf(p).length === 0) return true;
  return kind === 'size' ? stockFor(p, value, color) > 0 : stockFor(p, size, value) > 0;
}

/** Price for the chosen variant, when exactly one matches and it has its own price. */
export function priceFor(p, size, color) {
  const m = matching(p, size, color);
  return m.length === 1 && m[0].price != null ? Number(m[0].price) : Number(p?.price ?? 0);
}
