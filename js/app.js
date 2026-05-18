import { api } from './api.js';

const contentDiv = document.getElementById('app-content');
const pageTitle = document.getElementById('page-title');
const backBtn = document.getElementById('back-btn');
let cart = [], searchTimeout; 

// --- 1. SISTEM NAVIGASI ---
const pages = { home: renderHome, explore: renderExplore, cart: renderCart, settings: renderSettings };
window.navigate = (page) => {
    document.querySelectorAll('#bottom-nav button').forEach(btn => 
        btn.classList.toggle('active', btn.getAttribute('onclick')?.includes(page))
    );
    backBtn.style.display = (page === 'home') ? 'none' : 'flex';
    contentDiv.innerHTML = '<div style="text-align:center; padding:50px;">Memuat...</div>';
    pages[page]?.();
};
backBtn.onclick = () => navigate('home');

// --- 2. HALAMAN HOME (PROMO & RESTO) ---
async function renderHome() {
    pageTitle.textContent = 'FoodGo';
    try {
        const response = await api.getRestaurants();
        const restaurants = response.data || response;

        let allFood = [];
        restaurants.forEach(r => r.menu?.forEach(m => allFood.push({ ...m, restoName: r.name, restoSlug: r.slug })));
        
        const promoItems = allFood.sort(() => 0.5 - Math.random()).slice(0, 4);
        const tripleItems = [...promoItems, ...promoItems, ...promoItems];

        contentDiv.innerHTML = `
            <div class="promo-slider" id="promo-container">
                ${tripleItems.map((item, idx) => `
                    <div class="promo-item bg-${(idx % 4) + 1}" onclick="renderRestaurantDetail('${item.restoSlug}')">
                        <small style="opacity:0.8; font-weight:bold;">PROMO SPESIAL</small>
                        <h2 style="margin:5px 0; font-size:1.1rem;">${item.name}</h2>
                        <p style="margin:0; font-size:12px;">Di <b>${item.restoName}</b></p>
                        <div style="margin-top:10px; font-weight:bold;">Rp ${item.price.toLocaleString()}</div>
                    </div>`).join('')}
            </div>
            <h3 style="padding: 0 15px; margin-top: 20px;">Restoran Terdekat</h3>
            <div class="restaurant-list" style="padding: 0 15px; padding-bottom: 100px;">
                ${restaurants.map(res => `
                    <div class="card" onclick="renderRestaurantDetail('${res.slug}')" style="margin-bottom: 15px; cursor:pointer;">
                        <img src="${res.image}" style="width:100%; height:160px; object-fit:cover; border-radius: 12px 12px 0 0;">
                        <div style="padding:15px;">
                            <div style="display:flex; justify-content:space-between; align-items:center;">
                                <h4 style="margin:0;">${res.name}</h4>
                                <span style="font-size:12px; color:var(--primary); font-weight:bold;">🛵 Rp ${res.delivery_fee.toLocaleString()}</span>
                            </div>
                            <p style="font-size:12px; color:gray; margin:5px 0;">⭐ ${res.rating} • ${res.delivery_time}</p>
                        </div>
                    </div>`).join('')}
            </div>`;

        const slider = document.getElementById('promo-container');
        if (slider && promoItems.length > 0) {
            const itemWidth = slider.querySelector('.promo-item').offsetWidth + 15;
            const setWidth = itemWidth * promoItems.length;
            slider.scrollLeft = setWidth;
            slider.addEventListener('scroll', () => {
                if (slider.scrollLeft <= 5) slider.scrollLeft = setWidth;
                else if (slider.scrollLeft >= (setWidth * 2)) slider.scrollLeft = setWidth;
            });
        }
    } catch (err) {
        contentDiv.innerHTML = '<p style="text-align:center; padding:50px;">Gagal memuat data.</p>';
    }
}

// --- 3. HALAMAN EXPLORE (FILTER & SEARCH) ---
async function renderExplore() {
    pageTitle.textContent = 'Cari';
    try {
        const cats = await api.getCategories();
        const categories = cats.data || cats;

        contentDiv.innerHTML = `
            <div style="padding: 15px;">
                <input type="text" id="search-input" placeholder="Cari makanan atau resto..." style="width:100%; padding:14px; border-radius:12px; border:1px solid var(--border-color); background:var(--nav-bg); color:var(--text-color); outline:none;">
                <div style="margin-top:15px; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:12px; color:gray;">Waktu:</span>
                    <select id="time-filter" onchange="filterSearch(window.currentCat, null, document.getElementById('search-input').value)" style="flex:1; padding:10px; border-radius:8px; background:var(--nav-bg); color:var(--text-color); border:1px solid var(--border-color);">
                        <option value="all">Semua Waktu</option>
                        <option value="15">< 15 Menit</option>
                        <option value="25">< 25 Menit</option>
                        <option value="35">< 35 Menit</option>
                        <option value="over35">> 35 Menit</option>
                    </select>
                </div>
                <div class="category-list" style="display:flex; overflow-x:auto; gap:8px; margin-top:15px; scrollbar-width:none;">
                    <button class="cat-btn active" onclick="filterSearch('', this, document.getElementById('search-input').value)" style="padding:8px 16px; border-radius:20px; border:none; background:var(--primary); color:white; white-space:nowrap;">Semua</button>
                    ${categories.map(c => `<button class="cat-btn" onclick="filterSearch('${c.slug}', this, document.getElementById('search-input').value)" style="padding:8px 16px; border-radius:20px; border:none; background:var(--border-color); color:var(--text-color); white-space:nowrap;">${c.name}</button>`).join('')}
                </div>
                <div id="search-results" style="margin-top:20px; padding-bottom: 100px;"></div>
            </div>`;

        const input = document.getElementById('search-input');
        input.oninput = () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => filterSearch(window.currentCat, null, input.value), 800);
        };
        filterSearch('', null);
    } catch (err) { console.error(err); }
}

window.filterSearch = async function(catSlug, el, query = '') {
    if (el) {
        document.querySelectorAll('.cat-btn').forEach(b => { b.style.background = 'var(--border-color)'; b.style.color = 'var(--text-color)'; });
        el.style.background = 'var(--primary)'; el.style.color = 'white';
        window.currentCat = catSlug;
    }

    const filterValue = document.getElementById('time-filter')?.value || 'all';
    const searchTerm = query.toLowerCase();

    try {
        const data = await api.getRestaurants(1, 100, '', window.currentCat);
        const restos = data.data || data;

        const filtered = restos.filter(res => {
            const timeValue = parseInt(res.delivery_time) || 0;
            const matchResto = res.name.toLowerCase().includes(searchTerm);
            const matchMenu = res.menu && res.menu.some(m => m.name.toLowerCase().includes(searchTerm));
            
            const timeMatches = { '15': timeValue <= 15, '25': timeValue <= 25, '35': timeValue <= 35, 'over35': timeValue > 35, 'all': true };
            return (matchResto || matchMenu) && (timeMatches[filterValue] ?? true);
        });

        document.getElementById('search-results').innerHTML = filtered.map(res => {
            const matchedFood = res.menu?.find(m => m.name.toLowerCase().includes(searchTerm));
            return `
                <div class="card" onclick="renderRestaurantDetail('${res.slug}')" style="display:flex; gap:12px; padding:12px; align-items:center; margin-bottom:12px; cursor:pointer;">
                    <img src="${res.image}" style="width:70px; height:70px; border-radius:10px; object-fit:cover;">
                    <div style="flex:1;">
                        <div style="display:flex; justify-content:space-between;">
                            <b>${res.name}</b>
                            <span style="color:var(--primary); font-size:11px; font-weight:bold;">${res.delivery_time}</span>
                        </div>
                        <small>⭐ ${res.rating} • 🛵 Rp ${res.delivery_fee.toLocaleString()}</small>
                        ${searchTerm && matchedFood ? `<div style="margin-top:5px; font-size:10px; color:var(--primary); border:1px dashed var(--primary); padding:2px 5px; border-radius:4px;">Tersedia: ${matchedFood.name}</div>` : ''}
                    </div>
                </div>`;
        }).join('') || '<p style="text-align:center;">Tidak ditemukan.</p>';
    } catch (err) { console.error(err); }
};

// --- 4. DETAIL RESTORAN ---
window.renderRestaurantDetail = async function(slug) {
    pageTitle.textContent = 'Menu';
    backBtn.style.display = 'flex';
    try {
        const res = await api.getRestaurantDetail(slug);
        const rest = res.data || res;
        localStorage.setItem('current_delivery_fee', rest.delivery_fee);

        contentDiv.innerHTML = `
            <img src="${rest.image}" style="width:100%; height:200px; object-fit:cover;">
            <div style="padding:15px; padding-bottom: 100px;">
                <div style="display:flex; justify-content:space-between; align-items:start;">
                    <div>
                        <h2 style="margin:0;">${rest.name}</h2>
                        <p style="margin:5px 0; color:gray;">⭐ ${rest.rating} • ${rest.category.join(', ')}</p>
                    </div>
                    <div style="text-align:right;">
                        <b style="color:var(--primary); display:block;">Rp ${rest.delivery_fee.toLocaleString()}</b>
                        <small style="color:gray;">Ongkir • ${rest.delivery_time}</small>
                    </div>
                </div>
                <hr style="border:0; border-top:1px solid var(--border-color); margin:15px 0;">
                <h3>Daftar Menu</h3>
                ${rest.menu.map(item => `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid var(--border-color);">
                        <div><b>${item.name}</b><br><span style="color:var(--primary);">Rp ${item.price.toLocaleString()}</span></div>
                        <button onclick="addToCart(${item.id}, '${item.name}', ${item.price})" style="background:var(--primary); color:white; border:none; padding:8px 15px; border-radius:8px; cursor:pointer;">+</button>
                    </div>`).join('')}
            </div>`;
    } catch (err) { contentDiv.innerHTML = '<p>Gagal memuat menu.</p>'; }
};

// --- 5. KERANJANG & CHECKOUT ---
window.addToCart = (id, name, price) => {
    const item = cart.find(i => i.id === id);
    if (item) item.qty++; else cart.push({ id, name, price, qty: 1 });
    alert(`${name} ditambahkan!`);
};

function renderCart() {
    pageTitle.textContent = 'Keranjang';
    if (cart.length === 0) {
        contentDiv.innerHTML = '<p style="text-align:center; padding:50px;">Keranjang kosong.</p>';
        return;
    }
    const method = localStorage.getItem('paymentMethod') || 'Tunai';
    const deliveryFee = parseInt(localStorage.getItem('current_delivery_fee')) || 0;
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

    contentDiv.innerHTML = `
        <div style="padding:15px; padding-bottom: 100px;">
            ${cart.map(item => `
                <div style="padding:10px 0; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between;">
                    <span><b>${item.name}</b> (x${item.qty})</span>
                    <span>Rp ${(item.price * item.qty).toLocaleString()}</span>
                </div>`).join('')}
            <div style="margin-top:20px; padding:15px; background:var(--nav-bg); border-radius:12px; box-shadow:var(--shadow);">
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <span>Subtotal:</span> <span>Rp ${subtotal.toLocaleString()}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <span>Ongkos Kirim:</span> <span style="color:var(--primary);">+ Rp ${deliveryFee.toLocaleString()}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:15px;">
                    <span>Metode:</span> <b style="color:var(--primary); cursor:pointer;" onclick="navigate('settings')">${method} ></b>
                </div>
                <hr style="border:0; border-top:1px solid var(--border-color); margin:10px 0;">
                <div style="display:flex; justify-content:space-between; font-weight:bold; font-size:1.2rem;">
                    <span>Total:</span> <span>Rp ${(subtotal + deliveryFee).toLocaleString()}</span>
                </div>
                <button onclick="checkout()" style="width:100%; padding:15px; background:var(--primary); color:white; border:none; border-radius:10px; font-weight:bold; margin-top:15px; cursor:pointer;">BAYAR SEKARANG</button>
            </div>
        </div>`;
}

window.checkout = async function() {
    const method = localStorage.getItem('paymentMethod') || 'Tunai';
    try {
        await api.createOrder({ items: cart, method: method });
        alert(`Pesanan Berhasil via ${method}!`);
        cart = []; navigate('home');
    } catch (err) { alert("Gagal memesan."); }
};

// --- 6. SETTINGS ---
function renderSettings() {
    pageTitle.textContent = 'Pengaturan';
    const currentMethod = localStorage.getItem('paymentMethod') || 'Tunai';
    contentDiv.innerHTML = `
        <div style="padding:20px;">
            <div class="card" style="padding:15px; margin-bottom:15px;">
                <label style="font-weight:bold; display:block; margin-bottom:10px;">Metode Pembayaran</label>
                <select onchange="localStorage.setItem('paymentMethod', this.value)" style="width:100%; padding:10px; border-radius:8px; background:var(--bg-color); color:var(--text-color); border:1px solid var(--border-color);">
                    <option value="Tunai" ${currentMethod === 'Tunai' ? 'selected' : ''}>Tunai (COD)</option>
                    <option value="QRIS" ${currentMethod === 'QRIS' ? 'selected' : ''}>QRIS</option>
                    <option value="Dana" ${currentMethod === 'Dana' ? 'selected' : ''}>Dana</option>
                    <option value="Gopay" ${currentMethod === 'Gopay' ? 'selected' : ''}>Gopay</option>
                </select>
            </div>
            <div class="card" style="padding:15px;">
                <label style="font-weight:bold; display:block; margin-bottom:10px;">Tema</label>
                <select onchange="document.documentElement.setAttribute('data-theme', this.value)" style="width:100%; padding:10px; border-radius:8px; background:var(--bg-color); color:var(--text-color); border:1px solid var(--border-color);">
                    <option value="light">Terang</option>
                    <option value="dark">Gelap</option>
                </select>
            </div>
        </div>`;
}

// Jalankan aplikasi pertama kali
navigate('home');