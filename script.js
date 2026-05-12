import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, doc, updateDoc, query, where, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBurgDjsWrt8xL5dlj5nYg2NVwz7pMc23g",
  authDomain: "us-wear-luxury.firebaseapp.com",
  projectId: "us-wear-luxury",
  storageBucket: "us-wear-luxury.firebasestorage.app",
  messagingSenderId: "647201479180",
  appId: "1:647201479180:web:6333a41bfeac083afa2c29",
  measurementId: "G-GW4KKLVMCP"
};

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ── DATA ──
const products = [
  { id:1, name:'Silk Evening Gown',   category:'Women',      price:890,  badge:'New',      icon:'👗' },
  { id:2, name:'Cashmere Overcoat',   category:'Outerwear',  price:1250, badge:'Bestseller',icon:'🧥' },
  { id:3, name:'Tailored Blazer',     category:'Men',        price:680,  badge:null,       icon:'🧣' },
  { id:4, name:'Leather Tote Bag',    category:'Accessories',price:540,  badge:'New',      icon:'👜' },
  { id:5, name:'Wide-Leg Trousers',   category:'Women',      price:420,  badge:null,       icon:'👖' },
  { id:6, name:'Oxford Brogues',      category:'Footwear',   price:760,  badge:'Limited',  icon:'👞' },
  { id:7, name:'Merino Turtleneck',   category:'Men',        price:310,  badge:null,       icon:'🧶' },
  { id:8, name:'Pleated Midi Skirt',  category:'Women',      price:395,  badge:'New',      icon:'👗' },
  { id:9, name:'Suede Chelsea Boots', category:'Footwear',   price:820,  badge:null,       icon:'🥿' },
  { id:10,name:'Gold Chain Bracelet', category:'Accessories',price:195,  badge:'Trending', icon:'⌚' },
  { id:11,name:'Velvet Dinner Jacket',category:'Men',        price:980,  badge:'Limited',  icon:'🧥' },
  { id:12,name:'Structured Handbag',  category:'Accessories',price:640,  badge:null,       icon:'👝' },
];

let cart = [];
let orders = [];
let wishlist = new Set(JSON.parse(localStorage.getItem('uswl_wishlist') || '[]'));
let activeFilter = 'All';

// ── FIREBASE HELPERS ──
async function saveOrderToDB(order) {
  try {
    const docRef = await addDoc(collection(db, 'orders'), order);
    console.log('✅ Order saved to Firebase:', docRef.id);
    return docRef.id;
  } catch(e) {
    console.error('❌ Firebase error:', e);
    return null;
  }
}

async function loadOrdersFromDB() {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), orderBy('timestamp', 'desc')));
    orders = snap.docs.map(d => ({ ...d.data(), _docId: d.id }));
    console.log('✅ Loaded', orders.length, 'orders from Firebase');
  } catch(e) {
    console.error('❌ Load error:', e);
    orders = [];
  }
}

async function updateOrderStatusInDB(docId, status) {
  try {
    await updateDoc(doc(db, 'orders', docId), { status });
    console.log('✅ Status updated');
  } catch(e) {
    console.error('❌ Update error:', e);
  }
}

async function trackOrderFromDB(orderId, phone) {
  try {
    const snap = await getDocs(query(
      collection(db, 'orders'),
      where('id', '==', orderId),
      where('phone', '==', phone)
    ));
    if (snap.empty) return null;
    return { ...snap.docs[0].data(), _docId: snap.docs[0].id };
  } catch(e) {
    console.error('❌ Track error:', e);
    return null;
  }
}

// ── PAGES ──
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) pageEl.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (page === 'shop') renderShop();
  if (page === 'admin') {
    document.getElementById('adminLogin').style.display = 'block';
    document.getElementById('adminDashboard').style.display = 'none';
  }
  closeCart();
}
function scrollToSection(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
}

// ── PRODUCTS ──
function productCardHTML(p, showOverlay=true) {
  const wl = wishlist.has(p.id);
  return `
    <div class="product-card reveal">
      <div class="product-img-placeholder">
        <div style="background:linear-gradient(135deg,#1a1510,#2a2015);width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:80px;opacity:.2">${p.icon}</div>
        ${p.badge ? `<div class="product-badge">${p.badge}</div>` : ''}
        <button class="wishlist-btn ${wl?'active':''}" onclick="toggleWishlist(${p.id},this)">♥</button>
        ${showOverlay ? `<div class="product-overlay"><button class="add-to-cart-overlay" onclick="addToCart(${p.id})">Add to Cart</button></div>` : ''}
      </div>
      <div class="product-info">
        <div class="product-category">${p.category}</div>
        <div class="product-name">${p.name}</div>
        <div class="product-price"><strong>E.P${p.price.toLocaleString()}</strong></div>
      </div>
    </div>`;
}

function renderFeatured() {
  const featuredGrid = document.getElementById('featuredGrid');
  if (!featuredGrid) return;
  featuredGrid.innerHTML =
    products.slice(0,4).map(p => productCardHTML(p)).join('');
  observeReveal();
}

let filteredProducts = [...products];
function renderShop() {
  const searchInput = document.getElementById('searchInput');
  const shopGrid = document.getElementById('shopGrid');
  if (!shopGrid) return;
  const query = (searchInput?.value || '').toLowerCase();
  filteredProducts = products.filter(p => {
    const matchFilter = activeFilter === 'All' || p.category === activeFilter;
    const matchSearch = !query || p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query);
    return matchFilter && matchSearch;
  });
  shopGrid.innerHTML = filteredProducts.length
    ? filteredProducts.map(p => productCardHTML(p)).join('')
    : '<p style="color:var(--gray);font-family:Cormorant Garamond,serif;font-size:18px;padding:40px 0">No pieces found matching your search.</p>';
  observeReveal();
}
function setFilter(cat, btn) {
  activeFilter = cat;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderShop();
}
function filterProducts() { renderShop(); }
function filterByCategory(cat) {
  activeFilter = cat;
  document.querySelectorAll('.filter-btn').forEach(b => {
    b.classList.toggle('active', b.textContent === cat);
  });
  renderShop();
  window.location.href = 'products.html';
}

// ── WISHLIST ──
function toggleWishlist(id, btn) {
  if (wishlist.has(id)) { wishlist.delete(id); btn.classList.remove('active'); showToast('Removed from wishlist'); }
  else { wishlist.add(id); btn.classList.add('active'); showToast('Added to wishlist ♥'); }
  localStorage.setItem('uswl_wishlist', JSON.stringify([...wishlist]));
}

// ── CART ──
function addToCart(id) {
  const p = products.find(x => x.id === id);
  const existing = cart.find(x => x.id === id);
  if (existing) existing.qty++;
  else cart.push({ ...p, qty: 1 });
  updateCartUI();
  showToast('Added to cart');
}
function removeFromCart(id) {
  cart = cart.filter(x => x.id !== id);
  updateCartUI();
}
function changeQty(id, delta) {
  const item = cart.find(x => x.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) removeFromCart(id);
  else updateCartUI();
}
function updateCartUI() {
  const total = cart.reduce((s, x) => s + x.price * x.qty, 0);
  const count = cart.reduce((s, x) => s + x.qty, 0);
  const countEl = document.getElementById('cartCount');
  if (countEl) {
    countEl.textContent = count;
    countEl.classList.toggle('show', count > 0);
  }
  const cartTotalEl = document.getElementById('cartTotal');
  if (cartTotalEl) cartTotalEl.textContent = 'E.P' + total.toLocaleString();
  const itemsEl = document.getElementById('cartItems');
  if (!itemsEl) return;
  if (!cart.length) {
    itemsEl.innerHTML = '<div class="cart-empty">Your cart is empty.<br>Discover our collection.</div>';
    return;
  }
  itemsEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-img">${item.icon}</div>
      <div>
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-price">E.P${item.price.toLocaleString()}</div>
        <div class="cart-item-qty">
          <button class="qty-btn" onclick="changeQty(${item.id},-1)">−</button>
          <span class="qty-num">${item.qty}</span>
          <button class="qty-btn" onclick="changeQty(${item.id},1)">+</button>
        </div>
      </div>
      <span class="remove-item" onclick="removeFromCart(${item.id})">✕</span>
    </div>`).join('');
}
function toggleCart() {
  document.getElementById('cartOverlay')?.classList.toggle('open');
  document.getElementById('cartSidebar')?.classList.toggle('open');
}
function closeCart() {
  document.getElementById('cartOverlay')?.classList.remove('open');
  document.getElementById('cartSidebar')?.classList.remove('open');
}

// ── CHECKOUT ──
function openCheckout() {
  if (!cart.length) { showToast('Cart is empty'); return; }
  closeCart();
  const modal = document.getElementById('checkoutModal');
  if (modal) modal.classList.add('open');
}
function closeModal(id) { 
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('open'); 
}

// ── NOTIFICATION CONFIG ──
const ADMIN_WHATSAPP = '966537584409';
const ADMIN_EMAIL    = 'abdoherisha11@gmail.com';

const EMAILJS_PUBLIC_KEY  = 'YOUR_EMAILJS_PUBLIC_KEY';
const EMAILJS_SERVICE_ID  = 'YOUR_SERVICE_ID';
const EMAILJS_TEMPLATE_ID = 'YOUR_TEMPLATE_ID';

function sendWhatsAppNotification(order) {
  const msg = `🛍️ *طلب جديد - US WEAR LUXURY*\n\n` +
    `📋 *رقم الطلب:* ${order.id}\n` +
    `👤 *العميل:* ${order.customer}\n` +
    `📞 *الهاتف:* ${order.phone}\n` +
    `📧 *الإيميل:* ${order.email}\n` +
    `📍 *العنوان:* ${order.address}\n\n` +
    `🛒 *المنتجات:*\n${order.items}\n\n` +
    `💰 *الإجمالي:* E.P${order.total.toLocaleString()}\n` +
    `📅 *التاريخ:* ${order.date}\n\n` +
    `✅ الرجاء تأكيد الطلب في أقرب وقت.`;
  window.open(`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank');
}

function sendEmailNotification(order) {
  if (EMAILJS_PUBLIC_KEY === 'YOUR_EMAILJS_PUBLIC_KEY') return;
  emailjs.init(EMAILJS_PUBLIC_KEY);
  emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    to_email: ADMIN_EMAIL,
    order_id: order.id,
    customer_name: order.customer,
    customer_phone: order.phone,
    customer_email: order.email,
    address: order.address,
    items: order.items,
    total: 'E.P' + order.total.toLocaleString(),
    order_date: order.date,
  }).then(() => console.log('✅ Email sent')).catch(e => console.error('❌ Email error:', e));
}

async function placeOrder() {
  const first = document.getElementById('firstName').value.trim();
  const last  = document.getElementById('lastName').value.trim();
  const email = document.getElementById('checkoutEmail').value.trim();
  const phone = document.getElementById('checkoutPhone').value.trim();
  const addr  = document.getElementById('checkoutAddress').value.trim();
  if (!first || !last || !phone || !addr) { showToast('Please fill all fields'); return; }

  const btn = document.querySelector('#checkoutModal .btn-primary');
  btn.textContent = 'Placing order…';
  btn.disabled = true;

  const orderId = 'USW-' + Date.now().toString().slice(-6);
  const total   = cart.reduce((s,x) => s + x.price * x.qty, 0);
  const itemsLines = cart.map(x => `• ${x.name} ×${x.qty} — E.P${(x.price*x.qty).toLocaleString()}`).join('\n');

  const order = {
    id: orderId,
    customer: first + ' ' + last,
    email, phone,
    address: addr,
    items: itemsLines,
    total,
    status: 'pending',
    date: new Date().toLocaleDateString('ar-EG'),
    timestamp: Date.now()
  };

  const docId = await saveOrderToDB(order);
  order._docId = docId;
  orders.unshift(order);

  cart = [];
  updateCartUI();
  closeModal('checkoutModal');
  btn.textContent = 'Place Order';
  btn.disabled = false;
  const successOrderIdEl = document.getElementById('successOrderId');
  if (successOrderIdEl) successOrderIdEl.textContent = orderId;
  const successModal = document.getElementById('successModal');
  if (successModal) successModal.classList.add('open');

  sendWhatsAppNotification(order);
  sendEmailNotification(order);
}

// ── TRACK ──
async function trackOrder() {
  const oid   = document.getElementById('trackOrderId').value.trim();
  const phone = document.getElementById('trackPhone').value.trim();
  const result = document.getElementById('trackResult');
  if (!oid || !phone) { showToast('Enter Order ID and phone'); return; }
  if (!result) return;
  result.className = 'track-result show';
  result.innerHTML = '<p style="color:var(--gray);font-family:Cormorant Garamond,serif;font-size:18px">جاري البحث…</p>';
  const order = await trackOrderFromDB(oid, phone);
  if (!order) {
    result.innerHTML = '<p style="color:#c0392b;font-family:Cormorant Garamond,serif;font-size:18px">لم يتم العثور على الطلب. تحقق من رقم الطلب والهاتف.</p>';
    return;
  }
  const statusClass = { pending:'status-pending', confirmed:'status-confirmed', shipped:'status-shipped', delivered:'status-delivered' }[order.status] || 'status-pending';
  result.innerHTML = `
    <span class="order-status-badge ${statusClass}">${order.status}</span>
    <div style="font-family:'Playfair Display',serif;font-size:22px;margin-bottom:12px">${order.id}</div>
    <div style="color:var(--gray);font-size:12px;margin-bottom:6px">Customer: ${order.customer}</div>
    <div style="color:var(--gray);font-size:12px;margin-bottom:6px">Items: ${order.items}</div>
    <div style="color:var(--gray);font-size:12px;margin-bottom:6px">Address: ${order.address}</div>
    <div style="color:var(--gold);font-size:16px;margin-top:16px;font-family:'Playfair Display',serif">Total: E.P${order.total.toLocaleString()}</div>`;
}

// ── ADMIN ──
function showAdminLogin() { window.location.href = 'admin.html'; }
function adminLogin() {
  const pass = document.getElementById('adminPass').value;
  if (pass === 'admin123') {
    const adminLogin = document.getElementById('adminLogin');
    const adminDashboard = document.getElementById('adminDashboard');
    if (adminLogin) adminLogin.style.display = 'none';
    if (adminDashboard) adminDashboard.style.display = 'block';
    loadAndRenderAdmin();
  } else {
    showToast('Incorrect password');
  }
}
async function loadAndRenderAdmin() {
  const tbody = document.getElementById('ordersTableBody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--gray)">جاري التحميل…</td></tr>';
  await loadOrdersFromDB();
  renderAdmin();
}
function renderAdmin() {
  const total = orders.reduce((s,o) => s + (o.total||0), 0);
  const pending = orders.filter(o => o.status === 'pending').length;
  const totalOrdersNum = document.getElementById('totalOrdersNum');
  const totalRevenueNum = document.getElementById('totalRevenueNum');
  const pendingOrdersNum = document.getElementById('pendingOrdersNum');
  if (totalOrdersNum) totalOrdersNum.textContent = orders.length;
  if (totalRevenueNum) totalRevenueNum.textContent = 'E.P' + total.toLocaleString();
  if (pendingOrdersNum) pendingOrdersNum.textContent = pending;
  const tbody = document.getElementById('ordersTableBody');
  if (!tbody) return;
  if (!orders.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--gray)">لا توجد طلبات بعد.</td></tr>';
    return;
  }
  tbody.innerHTML = orders.map((o) => `
    <tr>
      <td style="color:var(--gold)">${o.id}</td>
      <td style="color:var(--white)">${o.customer}</td>
      <td style="font-size:11px">${o.items.replace(/\n/g,'<br>')}</td>
      <td style="color:var(--gold)">E.P${(o.total||0).toLocaleString()}</td>
      <td><span class="status-pill status-${o.status||'pending'}">${o.status||'pending'}</span></td>
      <td>
        <select style="background:var(--dark-gray);border:1px solid var(--border);color:var(--white);padding:4px 8px;font-size:11px;cursor:pointer" onchange="updateStatus('${o._docId}',this.value,this)">
          <option value="pending"   ${o.status==='pending'?'selected':''}>Pending</option>
          <option value="confirmed" ${o.status==='confirmed'?'selected':''}>Confirmed</option>
          <option value="shipped"   ${o.status==='shipped'?'selected':''}>Shipped</option>
          <option value="delivered" ${o.status==='delivered'?'selected':''}>Delivered</option>
        </select>
      </td>
    </tr>`).join('');
}
async function updateStatus(docId, status, selectEl) {
  selectEl.disabled = true;
  await updateOrderStatusInDB(docId, status);
  const order = orders.find(o => o._docId === docId);
  if (order) order.status = status;
  renderAdmin();
  showToast('Status updated ✓');
}

// ── TOAST ──
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ── SCROLL REVEAL ──
function observeReveal() {
  const els = document.querySelectorAll('.reveal:not(.visible)');
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        setTimeout(() => e.target.classList.add('visible'), i * 80);
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });
  els.forEach(el => obs.observe(el));
}

// ── NAV SCROLL ──
window.addEventListener('scroll', () => {
  const navbar = document.getElementById('navbar');
  if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 60);
});

// ── ACTIVE NAV HIGHLIGHTING ──
function setActiveNavLink() {
  const currentPage = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-links a').forEach(a => {
    const href = a.getAttribute('href');
    a.classList.toggle('active', currentPage === href || (currentPage === '' && href === 'index.html'));
  });
}

// ── EXPOSE TO GLOBAL (needed for inline onclick with type=module) ──
window.showPage          = showPage;
window.scrollToSection   = scrollToSection;
window.toggleCart        = toggleCart;
window.closeCart         = closeCart;
window.addToCart         = addToCart;
window.removeFromCart    = removeFromCart;
window.changeQty         = changeQty;
window.openCheckout      = openCheckout;
window.closeModal        = closeModal;
window.placeOrder        = placeOrder;
window.trackOrder        = trackOrder;
window.toggleWishlist    = toggleWishlist;
window.filterProducts    = filterProducts;
window.setFilter         = setFilter;
window.filterByCategory  = filterByCategory;
window.showAdminLogin    = showAdminLogin;
window.adminLogin        = adminLogin;
window.updateStatus      = updateStatus;

// ── INIT ──
renderFeatured();
observeReveal();
setActiveNavLink();
