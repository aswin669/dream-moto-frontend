/**
 * Size/colour choices for a product page. Variants (size + colour + stock,
 * set in admin) are the source of truth; the product's plain Sizes/Colours
 * lists are used only when it has no variants.
 */

const uniq = (list) => [...new Set(list.filter((v) => v != null && String(v).trim() !== ''))];
const variantsOf = (p) => (Array.isArray(p?.variants) ? p.variants : []);

export function productOptions(p) {
  const variants = variantsOf(p);
  if (variants.length > 0) {
    return { sizes: uniq(variants.map((v) => v.size)), colors: uniq(variants.map((v) => v.color)) };
  }
  return {
    sizes: uniq(Array.isArray(p?.sizes) ? p.sizes : []),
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
