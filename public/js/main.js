// main.js — Perfected Version (With Cart & Checkout)
// Keep this file at: /public/js/main.js

// === GLOBAL STATE ===
let allProducts = [];
let currentFilteredProducts = [];
let currentPage = 1;
const PRODUCTS_PER_PAGE = 6; 
let currentImageIndex = 0;
let modalProductImages = [];
let cart = []; // <--- ADDED: Cart State

// --- Admin specific ---
let adminProducts = [];
let adminPage = 1;
const ADMIN_PER_PAGE = 8;

// Buffers to hold image data (Base64 strings)
let adminImageBuffer = []; 
let editImageBuffer = []; 

const API_BASE = window.location.hostname === 'localhost' 
  ? 'http://localhost:3000' 
  : window.location.origin;

// === DOMContentLoaded ===
document.addEventListener('DOMContentLoaded', () => {
  // 1. Public pages
  if (document.getElementById('product-grid')) {
    runMainPageLogic();
    initHeroSlider();
    loadCart(); // <--- ADDED: Load saved cart
  }

  // 2. Login page
  if (document.getElementById('login-form')) runLoginPageLogic();

  // 3. Admin page
  if (document.getElementById('admin-product-list')) runAdminPageLogic();
});

/* ===========================
   1) PUBLIC / INDEX LOGIC
   =========================== */
function runMainPageLogic() {
  // Sticky header
  const header = document.querySelector('.site-header');
  if (header) {
    window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 50));
  }

  // Hamburger menu
  const navToggleBtn = document.getElementById('nav-toggle-btn');
  const navLinksContainer = document.getElementById('nav-links-container');
  if (navToggleBtn && navLinksContainer) {
    navToggleBtn.addEventListener('click', () => navLinksContainer.classList.toggle('open'));
  }

  // Search & Filters
  const searchBar = document.getElementById('search-bar');
  const suggestionsBox = document.getElementById('search-suggestions');
  
  if (searchBar && suggestionsBox) {
    searchBar.addEventListener('input', showSuggestions);
    searchBar.addEventListener('input', handleSearchFilter);
    searchBar.addEventListener('blur', () => setTimeout(()=> suggestionsBox.style.display = 'none', 200));
    searchBar.addEventListener('focus', showSuggestions);
    suggestionsBox.addEventListener('mousedown', handleSuggestionClick);
  }

  const filterContainer = document.getElementById('category-filters');
  if (filterContainer) filterContainer.addEventListener('click', handleCategoryFilter);

  const loadMoreBtn = document.getElementById('load-more-btn');
  if (loadMoreBtn) loadMoreBtn.addEventListener('click', handleLoadMore);

  // Modal logic
  const productGrid = document.getElementById('product-grid');
  const modal = document.getElementById('product-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  
  if (productGrid && modal && modalCloseBtn) {
    productGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-view-details');
      const addBtn = e.target.closest('.btn-add-cart'); // <--- ADDED: Handle Add Button

      if (btn) { e.preventDefault(); openProductModal(btn.dataset.id); }
      if (addBtn) { e.preventDefault(); addToCart(addBtn.dataset.id); } // <--- ADDED
    });
    modalCloseBtn.addEventListener('click', closeProductModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeProductModal(); });

    const carousel = document.getElementById('modal-image-carousel');
    if (carousel) {
      const prev = carousel.querySelector('.carousel-arrow.prev');
      const next = carousel.querySelector('.carousel-arrow.next');
      prev && prev.addEventListener('click', () => navigateCarousel(-1));
      next && next.addEventListener('click', () => navigateCarousel(1));
    }

    // <--- ADDED: Add to Cart from Modal
    const modalAddBtn = document.getElementById('modal-add-cart-btn');
    if (modalAddBtn) {
      modalAddBtn.addEventListener('click', () => {
        const currentId = modal.dataset.currentProductId;
        if(currentId) { addToCart(currentId); closeProductModal(); }
      });
    }
  }

  // <--- ADDED: Cart Modal Listeners
  const openCartBtn = document.getElementById('open-cart-btn');
  const cartModal = document.getElementById('cart-modal');
  const cartCloseBtn = document.getElementById('cart-close-btn');
  const checkoutBtn = document.getElementById('checkout-btn');
  const clearCartBtn = document.getElementById('clear-cart-btn');

  if (openCartBtn && cartModal) {
    openCartBtn.addEventListener('click', openCart);
    cartCloseBtn.addEventListener('click', () => cartModal.classList.add('hidden'));
    cartModal.addEventListener('click', (e) => { if(e.target === cartModal) cartModal.classList.add('hidden'); });
    
    checkoutBtn.addEventListener('click', checkoutViaWhatsApp);
    clearCartBtn.addEventListener('click', () => { if(confirm('Clear cart?')) { cart = []; saveCart(); } });
  }

  // Newsletter
  const newsletterForm = document.getElementById('newsletter-form');
  if (newsletterForm) newsletterForm.addEventListener('submit', handleNewsletterSubmit);

  // Initial load
  loadAllProducts();
}

/* ===========================
   ADDED: CART SYSTEM LOGIC
   =========================== */
function loadCart() {
  const saved = localStorage.getItem('amptech_cart');
  if (saved) { try { cart = JSON.parse(saved); } catch(e) { cart = []; } }
  updateCartUI();
}
function saveCart() {
  localStorage.setItem('amptech_cart', JSON.stringify(cart));
  updateCartUI();
}
function addToCart(productId) {
  const product = allProducts.find(p => String(p.id) === String(productId));
  if (!product) return;
  const existing = cart.find(item => item.id === product.id);
  if (existing) existing.qty++;
  else cart.push({ 
      id: product.id, 
      name: product.name, 
      price: product.salePrice > 0 ? product.salePrice : product.price, 
      image: (product.images && product.images.length) ? product.images[0] : '/images/placeholder.jpg', 
      qty: 1 
  });
  saveCart();
  alert(`${product.name} added to cart!`);
}
function updateCartUI() {
  const badge = document.getElementById('cart-count');
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  if (badge) badge.textContent = totalQty;
  
  // Only render items if modal is open (optimization)
  if(document.getElementById('cart-modal') && !document.getElementById('cart-modal').classList.contains('hidden')) {
      renderCartItems();
  }
}
function renderCartItems() {
  const container = document.getElementById('cart-items-container');
  const totalEl = document.getElementById('cart-total-price');
  if (!container) return;
  
  if (cart.length === 0) {
    container.innerHTML = '<p style="padding:20px; text-align:center;">Your cart is empty.</p>';
    totalEl.textContent = 'KSh 0.00';
    return;
  }
  let total = 0;
  container.innerHTML = cart.map((item, index) => {
    const itemTotal = item.price * item.qty;
    total += itemTotal;
    return `<div class="cart-item">
        <img src="${item.image}">
        <div class="cart-item-info"><h4>${escapeHtml(item.name)}</h4><p>KSh ${item.price} x ${item.qty}</p></div>
        <div class="cart-item-actions">
            <button onclick="changeQty(${index},1)">+</button>
            <button onclick="changeQty(${index},-1)">-</button>
            <button class="remove-btn" onclick="removeFromCart(${index})">&times;</button>
        </div>
    </div>`;
  }).join('');
  totalEl.textContent = `KSh ${total.toFixed(2)}`;
}

// Expose Cart Helpers globally for inline HTML onclicks
window.changeQty = function(i, change) { if(cart[i]) { cart[i].qty += change; if(cart[i].qty<=0) cart.splice(i,1); saveCart(); } };
window.removeFromCart = function(i) { cart.splice(i, 1); saveCart(); };
function openCart() { updateCartUI(); renderCartItems(); document.getElementById('cart-modal').classList.remove('hidden'); }

function checkoutViaWhatsApp() {
    if(cart.length===0) return alert("Cart is empty");
    
    // REPLACE WITH CLIENT PHONE NUMBER (No +)
    const phoneNumber = "254700123456"; 
    
    let msg = "Hello AmpTech, I'd like to order:\n\n";
    let total = 0;
    cart.forEach(i => { const s = i.price*i.qty; total+=s; msg += `- ${i.qty}x ${i.name} (KSh ${s})\n`; });
    msg += `\n*Total Amount: KSh ${total}*`;
    msg += `\n\nPlease confirm availability.`;
    
    window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(msg)}`, '_blank');
}

async function loadAllProducts() {
  const productGrid = document.getElementById('product-grid');
  try {
    const res = await fetch(`${API_BASE}/api/products`);
    if (!res.ok) throw new Error('Failed to fetch products');
    allProducts = await res.json();
    currentFilteredProducts = allProducts.slice();
    currentPage = 1;
    renderProductGrid();
  } catch (err) {
    console.error(err);
    if (productGrid) productGrid.innerHTML = '<p>Failed to load products. Is the server running?</p>';
  }
}

function renderProductGrid() {
  const productGrid = document.getElementById('product-grid');
  const loadMoreBtn = document.getElementById('load-more-btn');
  if (!productGrid) return;

  const start = (currentPage - 1) * PRODUCTS_PER_PAGE;
  const end = currentPage * PRODUCTS_PER_PAGE;
  const slice = currentFilteredProducts.slice(start, end);

  if (currentPage === 1) productGrid.innerHTML = '';
  displayProducts(slice, productGrid);

  if (loadMoreBtn) {
    if (currentFilteredProducts.length > end) loadMoreBtn.classList.remove('hidden');
    else loadMoreBtn.classList.add('hidden');
  }
}

function displayProducts(productsToDisplay, productGrid) {
  if (!productGrid) return;
  if (currentPage === 1 && productsToDisplay.length === 0) {
    productGrid.innerHTML = '<p>No products found.</p>';
    return;
  }

  productsToDisplay.forEach(product => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.id = `product-${product.id}`;

    let priceHTML = `KSh ${Number(product.price).toFixed(2)}`;
    if (product.salePrice && Number(product.salePrice) > 0) {
      priceHTML = `<span class="out-of-stock-price" style="text-decoration:line-through;color:#999">KSh ${Number(product.price).toFixed(2)}</span>
                   <span style="color:red;font-weight:bold;margin-left:6px">KSh ${Number(product.salePrice).toFixed(2)}</span>`;
    }

    const thumb = (product.images && product.images.length > 0) ? product.images[0] : '/images/placeholder.jpg';
    const isStock = product.stock > 0;

    // <--- UPDATED: Card Content with TWO Buttons side-by-side
    const content = `
      <div class="card-image-container">
         <img src="${thumb}" alt="${escapeHtml(product.name)}" style="${!isStock ? 'opacity:0.6' : ''}">
      </div>
      <div class="card-content">
        <h3>${escapeHtml(product.name)}</h3>
        <p class="price">${priceHTML}</p>
        ${!isStock ? '<div class="out-of-stock-notice">OUT OF STOCK</div>' : ''}
        
        <div class="card-actions" style="margin-top:auto; display:flex; gap:10px;">
             <button class="btn-secondary btn-view-details" data-id="${product.id}" style="flex:1;">View</button>
             ${isStock ? 
               `<button class="btn-primary btn-add-cart" data-id="${product.id}" style="flex:1; display:flex; align-items:center; justify-content:center; gap:5px;">
                  <i class="fas fa-cart-plus"></i> Add
               </button>` 
               : ''}
        </div>
      </div>`;

    card.innerHTML = content;
    productGrid.appendChild(card);
  });
}

function handleCategoryFilter(e) {
  const btn = e.target.closest('.filter-btn');
  if (!btn) return;
  document.querySelectorAll('#category-filters .filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const cat = btn.dataset.category;
  currentFilteredProducts = (cat === 'all') ? allProducts.slice() : allProducts.filter(p => p.category === cat);
  currentPage = 1;
  renderProductGrid();
}

function handleSearchFilter(e) {
  const q = e.target.value.trim().toLowerCase();
  currentFilteredProducts = allProducts.filter(p => {
    return p.name.toLowerCase().includes(q) || 
           (p.description && p.description.toLowerCase().includes(q)) ||
           (p.category && p.category.toLowerCase().includes(q));
  });
  currentPage = 1;
  renderProductGrid();
}

function handleLoadMore(e) {
  e.preventDefault();
  currentPage++;
  renderProductGrid();
}

function showSuggestions() {
  const searchBar = document.getElementById('search-bar');
  const suggestionsBox = document.getElementById('search-suggestions');
  if (!searchBar || !suggestionsBox) return;
  
  const q = searchBar.value.trim().toLowerCase();
  if (!q) { suggestionsBox.style.display = 'none'; return; }
  
  const filtered = allProducts.filter(p => p.name.toLowerCase().includes(q));
  if (!filtered.length) { suggestionsBox.style.display = 'none'; return; }
  
  suggestionsBox.innerHTML = filtered.slice(0,8).map(p => `<a href="#product-${p.id}" class="suggestion-item">${escapeHtml(p.name)}</a>`).join('');
  suggestionsBox.style.display = 'block';
}

function handleSuggestionClick(e) {
  e.preventDefault();
  const target = e.target.closest('.suggestion-item');
  if (!target) return;
  const href = target.getAttribute('href');
  const dest = document.querySelector(href);
  if (dest) dest.scrollIntoView({behavior:'smooth', block:'center'});
  
  const sb = document.getElementById('search-bar');
  if (sb) sb.value = '';
  document.getElementById('search-suggestions').style.display = 'none';
}

/* ===========================
   1b) Modal / Carousel
   =========================== */
function openProductModal(productId) {
  const product = allProducts.find(p => String(p.id) === String(productId));
  if (!product) return;
  const modal = document.getElementById('product-modal');
  if (!modal) return;

  // <--- ADDED: Save ID for the Add to Cart button inside modal
  modal.dataset.currentProductId = product.id;

  document.getElementById('modal-title').textContent = product.name || '';
  const priceEl = document.getElementById('modal-price');
  
  if (priceEl) {
    if (product.salePrice && Number(product.salePrice) > 0) {
      priceEl.innerHTML = `<span style="text-decoration:line-through;color:#999">KSh ${Number(product.price).toFixed(2)}</span>
                           <span style="color:red;margin-left:6px">KSh ${Number(product.salePrice).toFixed(2)}</span>`;
    } else priceEl.textContent = `KSh ${Number(product.price).toFixed(2)}`;
  }
  const desc = document.getElementById('modal-description');
  desc && (desc.textContent = product.description || '');

  const stockEl = document.getElementById('modal-stock');
  if (stockEl) {
    if (Number(product.stock) > 0) {
      stockEl.textContent = `In Stock (${product.stock} available)`;
      stockEl.className = 'modal-stock in-stock';
    } else {
      stockEl.textContent = 'Out of Stock';
      stockEl.className = 'modal-stock out-of-stock';
    }
  }

  const carouselImagesContainer = modal.querySelector('.carousel-images');
  const carouselDots = modal.querySelector('.carousel-dots');
  const prev = modal.querySelector('.carousel-arrow.prev');
  const next = modal.querySelector('.carousel-arrow.next');

  if (!carouselImagesContainer) return;
  carouselImagesContainer.innerHTML = '';
  carouselDots && (carouselDots.innerHTML = '');
  modalProductImages = product.images || [];
  currentImageIndex = 0;

  if (modalProductImages.length > 0) {
    modalProductImages.forEach((url, idx) => {
      const img = document.createElement('img');
      img.src = url;
      img.alt = `${product.name} - Image ${idx+1}`;
      carouselImagesContainer.appendChild(img);

      if (carouselDots) {
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.dataset.index = idx;
        dot.addEventListener('click', () => goToSlide(idx));
        carouselDots.appendChild(dot);
      }
    });
    const multiple = modalProductImages.length > 1;
    prev && prev.classList.toggle('hidden', !multiple);
    next && next.classList.toggle('hidden', !multiple);
    carouselDots && carouselDots.classList.toggle('hidden', !multiple);
    updateCarouselDisplay();
  } else {
    carouselImagesContainer.innerHTML = '<img src="/images/placeholder.jpg" alt="No image">';
    prev && prev.classList.add('hidden');
    next && next.classList.add('hidden');
    carouselDots && carouselDots.classList.add('hidden');
  }

  modal.classList.remove('hidden');
}

function closeProductModal() {
  const modal = document.getElementById('product-modal');
  modal && modal.classList.add('hidden');
  modalProductImages = [];
  currentImageIndex = 0;
}
function updateCarouselDisplay() {
  const container = document.querySelector('#modal-image-carousel .carousel-images');
  if (!container || !modalProductImages.length) return;
  container.style.transform = `translateX(${-currentImageIndex * 100}%)`;
  const dots = document.querySelectorAll('#modal-image-carousel .dot');
  dots.forEach((d, i) => d.classList.toggle('active', i === currentImageIndex));
}
function navigateCarousel(direction) {
  if (!modalProductImages.length) return;
  currentImageIndex += direction;
  if (currentImageIndex < 0) currentImageIndex = modalProductImages.length - 1;
  if (currentImageIndex >= modalProductImages.length) currentImageIndex = 0;
  updateCarouselDisplay();
}
function goToSlide(i) { currentImageIndex = i; updateCarouselDisplay(); }

/* ===========================
   2) LOGIN LOGIC
   =========================== */
function runLoginPageLogic() {
  const loginForm = document.getElementById('login-form');
  const messageEl = document.getElementById('login-message');
  if (!loginForm) return;

  // If already logged in, redirect
  if (localStorage.getItem('token')) {
    window.location.href = '/admin.html';
    return;
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    messageEl.textContent = 'Logging in...';
    messageEl.style.color = '#666';
    
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    
    try {
      const res = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({email,password})
      });
      const data = await res.json();
      if (res.ok && data.token) {
        localStorage.setItem('token', data.token);
        window.location.href = '/admin.html';
      } else {
        messageEl.textContent = data.message || 'Login failed';
        messageEl.style.color = 'red';
      }
    } catch (err) {
      messageEl.textContent = 'Error connecting to server';
      messageEl.style.color = 'red';
    }
  });
}

/* ===========================
   3) ADMIN LOGIC
   =========================== */
function runAdminPageLogic() {
  const token = localStorage.getItem('token');
  if (!token) { window.location.href = '/login.html'; return; }

  const addForm = document.getElementById('add-product-form');
  const productList = document.getElementById('admin-product-list');
  const formMessage = document.getElementById('form-message');
  const logoutBtn = document.getElementById('logout-btn');
  const prevBtn = document.getElementById('prev-page');
  const nextBtn = document.getElementById('next-page');
  
  // Add Form Elements
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');
  const previews = document.getElementById('image-previews');
  const clearImagesBtn = document.getElementById('clear-images');

  // Edit Modal Elements
  const editModal = document.getElementById('edit-product-modal');
  const editClose = document.getElementById('edit-modal-close');
  const editForm = document.getElementById('edit-product-form');
  const editPreviews = document.getElementById('edit-image-previews');
  const editDropzone = document.getElementById('edit-dropzone');
  const editFileInput = document.getElementById('edit-file-input');

  // --- DRAG & DROP HANDLERS (Generic) ---
  function setupDragDrop(dz, inp, previewContainer, buffer) {
     if (!dz || !inp) return;
     
     ['dragenter','dragover'].forEach(evt => dz.addEventListener(evt, (e)=> { e.preventDefault(); dz.classList.add('dragover'); }));
     ['dragleave','drop','dragend'].forEach(evt => dz.addEventListener(evt, (e)=> { e.preventDefault(); dz.classList.remove('dragover'); }));

     dz.addEventListener('drop', async (e) => {
       const files = Array.from(e.dataTransfer.files || []);
       await handleFilesUpload(files, buffer, previewContainer);
     });
     
     // Clicking dropzone opens file dialog
     dz.addEventListener('click', () => inp.click());

     inp.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        await handleFilesUpload(files, buffer, previewContainer);
        inp.value = ''; // reset so same file can be selected again
     });
  }

  // Setup Add Form Drag/Drop
  if (dropzone) setupDragDrop(dropzone, fileInput, previews, adminImageBuffer);

  // Setup Edit Form Drag/Drop
  if (editDropzone) setupDragDrop(editDropzone, editFileInput, editPreviews, editImageBuffer);

  // Clear button (Add Form)
  if(clearImagesBtn) {
      clearImagesBtn.addEventListener('click', (e) => {
          e.preventDefault();
          adminImageBuffer.length = 0; // Clear array
          renderEditablePreviews(previews, adminImageBuffer);
      });
  }

  // Logout
  if (logoutBtn) logoutBtn.addEventListener('click', () => { 
      localStorage.removeItem('token'); 
      window.location.href = '/login.html'; 
  });

  // --- ADD PRODUCT SUBMIT ---
  if (addForm) {
    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      formMessage.textContent = 'Saving...';
      
      const product = {
        name: document.getElementById('product-name').value.trim(),
        price: parseFloat(document.getElementById('product-price').value) || 0,
        salePrice: parseFloat(document.getElementById('product-sale-price').value) || 0,
        description: document.getElementById('product-description').value.trim(),
        images: adminImageBuffer.length ? adminImageBuffer : ['/images/placeholder.jpg'],
        stock: parseInt(document.getElementById('product-stock').value,10) || 0,
        category: document.getElementById('product-category').value.trim() || 'General'
      };

      try {
        const res = await fetch(`${API_BASE}/api/products`, {
          method: 'POST',
          headers: {'Content-Type':'application/json', 'Authorization': `Bearer ${token}`},
          body: JSON.stringify(product)
        });
        const data = await res.json();
        
        if (res.ok) {
          formMessage.textContent = 'Product added successfully!';
          formMessage.style.color = 'green';
          addForm.reset();
          adminImageBuffer.length = 0; // clear buffer
          previews.innerHTML = ''; 
          loadAdminProducts(); 
        } else {
          if (res.status === 401 || res.status === 403) {
            alert("Session expired. Please login again.");
            localStorage.removeItem('token');
            window.location.href = '/login.html';
            return;
          }
          throw new Error(data.message || 'Failed to add product');
        }
      } catch (err) {
        formMessage.textContent = err.message;
        formMessage.style.color = 'red';
      }
    });
  }

  // --- EDIT PRODUCT MODAL ---
  if (editClose) editClose.addEventListener('click', () => editModal.classList.add('hidden'));
  if (editModal) editModal.addEventListener('click', (e)=> { if (e.target === editModal) editModal.classList.add('hidden'); });

  if (editForm) {
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('edit-product-id').value;
      
      const updated = {
        name: document.getElementById('edit-product-name').value.trim(),
        price: parseFloat(document.getElementById('edit-product-price').value) || 0,
        salePrice: parseFloat(document.getElementById('edit-product-sale-price')?.value || 0) || 0,
        stock: parseInt(document.getElementById('edit-product-stock').value,10) || 0,
        category: document.getElementById('edit-product-category').value.trim() || 'General',
        description: document.getElementById('edit-product-description').value.trim(),
        // Use the buffer directly. If empty, it stays empty (or logic in server handles it)
        images: editImageBuffer.length ? editImageBuffer : ['/images/placeholder.jpg']
      };

      try {
        const res = await fetch(`${API_BASE}/api/products/${id}`, {
          method: 'PUT',
          headers: {'Content-Type':'application/json','Authorization': `Bearer ${token}`},
          body: JSON.stringify(updated)
        });
        if (res.ok) {
          alert('Product updated!');
          editModal.classList.add('hidden');
          editImageBuffer.length = 0; // Clear buffer
          loadAdminProducts();
        } else {
          const d = await res.json();
          throw new Error(d.message || 'Update failed');
        }
      } catch (err) {
        alert(err.message || 'Error updating');
      }
    });
  }

  // --- LIST CLICKS (Edit / Delete) ---
  if (productList) {
      productList.addEventListener('click', async (e) => {
        // DELETE
        const del = e.target.closest('.btn-delete');
        if (del) {
          if (!confirm('Are you sure you want to delete this product?')) return;
          const id = del.dataset.id;
          try {
            const res = await fetch(`${API_BASE}/api/products/${id}`, { method:'DELETE', headers: {'Authorization': `Bearer ${token}` } });
            if (!res.ok) throw new Error('Delete failed');
            loadAdminProducts();
          } catch (err) {
            alert(err.message);
          }
          return;
        }

        // EDIT
        const edt = e.target.closest('.btn-edit');
        if (edt) {
          const id = edt.dataset.id;
          try {
            // Fetch latest data to ensure we have it all
            const res = await fetch(`${API_BASE}/api/products/${id}`);
            const product = await res.json();
            
            // Populate inputs
            document.getElementById('edit-product-id').value = product.id;
            document.getElementById('edit-product-name').value = product.name;
            document.getElementById('edit-product-price').value = product.price;
            document.getElementById('edit-product-sale-price').value = product.salePrice || 0;
            document.getElementById('edit-product-stock').value = product.stock;
            document.getElementById('edit-product-category').value = product.category;
            document.getElementById('edit-product-description').value = product.description;

            // Load images into buffer and render them with DELETE buttons
            editImageBuffer = (product.images && product.images.length) ? product.images.slice() : [];
            renderEditablePreviews(editPreviews, editImageBuffer);
            
            editModal.classList.remove('hidden');
          } catch (err) {
            alert('Could not load product for editing');
          }
        }
      });
  }

  // Pagination
  if (prevBtn) prevBtn.addEventListener('click', () => { if (adminPage > 1) { adminPage--; loadAdminProducts(); }});
  if (nextBtn) nextBtn.addEventListener('click', () => { adminPage++; loadAdminProducts(); });


  // Init
  adminPage = 1;
  loadAdminProducts();
}

async function loadAdminProducts() {
  const productList = document.getElementById('admin-product-list');
  const pageInfoEl = document.getElementById('page-info');
  if (!productList) return;

  try {
    const res = await fetch(`${API_BASE}/api/products`);
    if (!res.ok) throw new Error('Failed to fetch products');
    adminProducts = await res.json();

    const total = adminProducts.length;
    const start = (adminPage - 1) * ADMIN_PER_PAGE;
    const pageItems = adminProducts.slice(start, start + ADMIN_PER_PAGE);

    productList.innerHTML = '';
    pageItems.forEach(p => {
        // Use first image as thumb
        const thumb = (p.images && p.images.length) ? p.images[0] : '/images/placeholder.jpg';
        
        const item = document.createElement('div');
        item.className = 'admin-product-item';
        item.innerHTML = `
          <img src="${thumb}" alt="thumb" style="width:60px; height:60px; object-fit:cover; border-radius:4px;">
          <div class="admin-product-meta">
            <h4>${escapeHtml(p.name)}</h4>
            <div class="meta-row"><span>${escapeHtml(p.category)}</span> <span>Stock: ${p.stock}</span></div>
            <div class="admin-product-actions">
              <button class="btn-edit" data-id="${p.id}">Edit</button>
              <button class="btn-delete" data-id="${p.id}">Delete</button>
            </div>
          </div>
        `;
        productList.appendChild(item);
    });

    const totalPages = Math.max(1, Math.ceil(total / ADMIN_PER_PAGE));
    if (pageInfoEl) pageInfoEl.textContent = `Page ${adminPage} / ${totalPages}`;
    
    const prevBtn = document.getElementById('prev-page');
    const nextBtn = document.getElementById('next-page');
    if (prevBtn) prevBtn.disabled = adminPage <= 1;
    if (nextBtn) nextBtn.disabled = adminPage >= totalPages;

  } catch (err) {
    console.error(err);
    productList.innerHTML = '<p>Error loading products.</p>';
  }
}

/* ===========================
   4) HELPERS: File Uploads & Previews
   =========================== */
async function handleFilesUpload(files, bufferArray, container) {
  if (!files || !files.length) return;
  
  for (const f of files) {
    if (!f.type.startsWith('image/')) continue;
    
    // Warning: Large files might slow down the app since we are using JSON
    if(f.size > 10 * 1024 * 1024) {
        alert(`Image ${f.name} is too large (>10MB). Please resize it.`);
        continue;
    }

    const dataUrl = await fileToDataURL(f);
    bufferArray.push(dataUrl);
  }
  // Re-render all images in the buffer
  renderEditablePreviews(container, bufferArray);
}

// Renders images WITH remove buttons
function renderEditablePreviews(container, bufferArray) {
    if (!container) return;
    container.innerHTML = ''; // clear current
    
    bufferArray.forEach((url, idx) => {
        const card = document.createElement('div');
        card.className = 'preview-thumb';
        // Adding a remove button
        card.innerHTML = `
            <img src="${url}" alt="preview">
            <button type="button" class="remove-thumb" data-idx="${idx}">&times;</button>
        `;
        
        // Handle removal
        card.querySelector('.remove-thumb').addEventListener('click', (e) => {
             // We need to remove based on the CURRENT index in the buffer
             // Since we re-render every time, the dataset.idx is accurate for this render cycle
             const indexToRemove = parseInt(e.target.dataset.idx);
             bufferArray.splice(indexToRemove, 1);
             renderEditablePreviews(container, bufferArray);
        });

        container.appendChild(card);
    });
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

/* ===========================
   5) Newsletter
   =========================== */
async function handleNewsletterSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const emailInput = document.getElementById('newsletter-email');
  const email = emailInput?.value;
  const msgEl = document.getElementById('newsletter-message');
  
  if(!email) return;

  try {
    const res = await fetch(`${API_BASE}/api/subscribe`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email})
    });
    const data = await res.json();
    msgEl.textContent = data.message || (res.ok ? 'Subscribed' : 'Error');
    msgEl.style.color = res.ok ? 'green' : 'red';
    if (res.ok) form.reset();
  } catch (err) {
    msgEl.textContent = 'Could not connect to server';
    msgEl.style.color = 'red';
  }
}

/* ===========================
   Utilities
   =========================== */
function escapeHtml(s='') {
  return String(s)
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');
}

/* ===========================
   HERO SLIDER LOGIC
   =========================== */
function initHeroSlider() {
  const slides = document.querySelectorAll('.hero-slide');
  if (slides.length === 0) return;

  let currentSlide = 0;
  const slideInterval = 5000; // Change slide every 5 seconds

  setInterval(() => {
    // 1. Remove active class from current slide
    slides[currentSlide].classList.remove('active');

    // 2. Calculate next slide index (loop back to 0 if at end)
    currentSlide = (currentSlide + 1) % slides.length;

    // 3. Add active class to next slide
    slides[currentSlide].classList.add('active');
  }, slideInterval);
}