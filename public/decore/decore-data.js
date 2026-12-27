// Dream Decore: what the page has loaded from the API, kept in memory only.
// Nothing here is made up; a part stays empty until the API returns it.

// Wrapped so the file can load again in the same tab (leaving a store and coming back).
(function () {
'use strict';

// Earlier versions saved a sample database (people, orders, addresses) here.
try { localStorage.removeItem('dream_decore_db_v1'); } catch { /* storage blocked */ }

window.DB = {
  data: {
    categories: [],
    products: [],
    banners: [],
    flashSales: [],
    deals: [],
    addresses: [],
    settings: {}
  },
  getProducts() { return this.data.products; },
  getProduct(id) { return this.data.products.find(p => String(p.id) === String(id)); },
  getCategories() { return this.data.categories; },
  getSettings() { return this.data.settings; }
};

})();
