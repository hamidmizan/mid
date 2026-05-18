// Konfigurasi API tersentralisasi [cite: 1, 117]
const BASE_URL = 'http://192.168.43.143:3000/api/v1';

const req = async (url, opt) => {
    const res = await fetch(`${BASE_URL}${url}`, opt);
    if (!res.ok) throw new Error('API Error');
    return res.json();
};

export const api = {
    getRestaurants: (p=1, pp=20, s='', c='', r='', q='') => 
        req(`/restaurants?${new URLSearchParams({ page: p, per_page: pp, search: s, category: c, rating: r, sort_by: q })}`),
    getRestaurantDetail: (slug) => req(`/restaurants/${slug}`),
    getCategories: () => req('/categories'),
    createOrder: (data) => req('/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
};