document.addEventListener('DOMContentLoaded', () => {
    // Navigation Scroll Effect
    const navbar = document.querySelector('.navbar');
    
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // Mobile Menu Toggle
    const menuToggle = document.querySelector('.menu-toggle');
    const navMenu = document.querySelector('.nav-menu');
    
    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
            
            // Animate hamburger to X
            // Toggle generic 'active' class on menuToggle for future CSS animations if needed
            menuToggle.classList.toggle('active');
        });
    }

    // Close mobile menu when clicking a link
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
            menuToggle.classList.remove('active');
        });
    });

    // Scroll Reveal Animation
    const revealElements = document.querySelectorAll('.feature-box, .collection-item, .about-grid, .newsletter-content');
    
    const revealOnScroll = () => {
        const windowHeight = window.innerHeight;
        const elementVisible = 150;

        revealElements.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            
            if (elementTop < windowHeight - elementVisible) {
                element.classList.add('active', 'reveal');
            }
        });
    };

    window.addEventListener('scroll', revealOnScroll);
    // Trigger once on load
    revealOnScroll();

    // --- User accounts & shopping cart functionality ---

    function getCurrentUserEmail() {
        return localStorage.getItem('nexoraCurrentUser') || null;
    }

    function getCartKey() {
        const user = getCurrentUserEmail();
        return user ? `nexoraCart:${user}` : 'nexoraCart:guest';
    }

    async function hashPassword(password) {
        const enc = new TextEncoder();
        const data = enc.encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function getUsers() {
        try { return JSON.parse(localStorage.getItem('nexoraUsers') || '[]'); } catch (e) { return []; }
    }

    function saveUsers(users) { localStorage.setItem('nexoraUsers', JSON.stringify(users)); }

    function loadCart() {
        try {
            return JSON.parse(localStorage.getItem(getCartKey()) || '[]');
        } catch (e) { return []; }
    }

    function saveCart(cart) {
        localStorage.setItem(getCartKey(), JSON.stringify(cart));
        updateCartCount();
    }

    function updateCartCount() {
        const cart = loadCart();
        const count = cart.reduce((sum, i) => sum + (i.quantity || 1), 0);
        document.querySelectorAll('.cart').forEach(el => {
            el.textContent = `Bag (${count})`;
            el.href = 'cart.html';
        });
        renderAccountLink();
    }

    updateCartCount();

    // merge guest cart into user cart after login
    function migrateGuestCartToUser(userEmail) {
        try {
            const guest = JSON.parse(localStorage.getItem('nexoraCart:guest') || '[]');
            if (!guest.length) return;
            const userKey = `nexoraCart:${userEmail}`;
            const existing = JSON.parse(localStorage.getItem(userKey) || '[]');
            const merged = [...existing];
            guest.forEach(g => {
                const found = merged.find(m => m.id === g.id);
                if (found) found.quantity = (found.quantity || 1) + (g.quantity || 1);
                else merged.push(g);
            });
            localStorage.setItem(userKey, JSON.stringify(merged));
            localStorage.removeItem('nexoraCart:guest');
        } catch (e) { /* ignore */ }
    }

    // Account UI
    function renderAccountLink() {
        const email = getCurrentUserEmail();
        const users = getUsers();
        const user = email && users.find(u => u.email === email);
        document.querySelectorAll('.account-link').forEach(el => {
            if (user) {
                el.textContent = `Hi, ${user.name.split(' ')[0]}`;
                el.href = 'profile.html';
            } else {
                el.textContent = 'Sign in';
                el.href = 'login.html';
            }
        });
    }

    renderAccountLink();

    // Add to cart buttons (on shop page)
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = btn.dataset.id;
            const name = btn.dataset.name;
            const price = parseFloat(btn.dataset.price) || 0;
            const image = btn.dataset.image || '';

            const cart = loadCart();
            const existing = cart.find(p => p.id === id);
            if (existing) {
                existing.quantity = (existing.quantity || 1) + 1;
            } else {
                cart.push({ id, name, price, image, quantity: 1 });
            }
            saveCart(cart);
            btn.textContent = 'Added';
            setTimeout(() => btn.textContent = 'Add to bag', 1200);
        });
    });

    // Shop page: search and sort
    const productGrid = document.querySelector('.product-grid');
    const searchInput = document.getElementById('product-search');
    const sortSelect = document.getElementById('product-sort');
    const productCount = document.getElementById('product-count');

    function updateProductCount() {
        if (!productGrid || !productCount) return;
        const visible = productGrid.querySelectorAll('.product-item:not([hidden])').length;
        productCount.textContent = visible;
    }

    if (searchInput && productGrid) {
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.trim().toLowerCase();
            productGrid.querySelectorAll('.product-item').forEach(item => {
                const btn = item.querySelector('.add-to-cart');
                const name = (btn && btn.dataset.name || item.querySelector('h3')?.textContent || '').toLowerCase();
                item.hidden = q ? !name.includes(q) : false;
            });
            updateProductCount();
        });
    }

    if (sortSelect && productGrid) {
        sortSelect.addEventListener('change', () => {
            const items = Array.from(productGrid.querySelectorAll('.product-item'));
            const mode = sortSelect.value;
            if (mode === 'price-asc' || mode === 'price-desc') {
                items.sort((a, b) => {
                    const pa = parseFloat(a.querySelector('.add-to-cart')?.dataset.price || 0);
                    const pb = parseFloat(b.querySelector('.add-to-cart')?.dataset.price || 0);
                    return mode === 'price-asc' ? pa - pb : pb - pa;
                });
            }
            // reattach in new order
            items.forEach(i => productGrid.appendChild(i));
        });
    }

    updateProductCount();

    // If we're on the cart page, render cart contents and wire up remove/checkout
    if (document.getElementById('cart-contents')) {
        const cartContainer = document.getElementById('cart-contents');
        const emptyEl = document.getElementById('cart-empty');
        const checkoutSection = document.getElementById('checkout-section');
        const orderSuccess = document.getElementById('order-success');
        const summaryItems = document.getElementById('summary-items');
        const summaryTotal = document.getElementById('summary-total');
        const clearCartBtn = document.getElementById('clear-cart-btn');
        const checkoutBtn = document.getElementById('checkout-btn');

        function renderCart() {
            const cart = loadCart();
            cartContainer.innerHTML = '';
            if (!cart.length) {
                emptyEl.style.display = '';
                checkoutSection.style.display = 'none';
                return;
            }
            emptyEl.style.display = 'none';
            checkoutSection.style.display = '';

            let total = 0;
            cart.forEach((item, idx) => {
                total += item.price * (item.quantity || 1);

                const row = document.createElement('div');
                row.className = 'cart-row';

                row.innerHTML = `
                    <img src="${item.image}" alt="${item.name}" style="width:96px; height:96px; object-fit:cover">
                    <div class="item-info">
                        <strong>${item.name}</strong>
                        <div>$${item.price.toFixed(2)}</div>
                        <div class="qty-controls"> 
                            <button class="qty-decrease" data-idx="${idx}">-</button>
                            <input data-idx="${idx}" type="number" min="1" value="${item.quantity || 1}">
                            <button class="qty-increase" data-idx="${idx}">+</button>
                        </div>
                    </div>
                    <div>
                        <button class="remove-item" data-idx="${idx}">Remove</button>
                    </div>
                `;

                cartContainer.appendChild(row);
            });

            // update summary
            if (summaryItems && summaryTotal) {
                summaryItems.innerHTML = '';
                cart.forEach(item => {
                    const li = document.createElement('div');
                    li.style.display = 'flex';
                    li.style.justifyContent = 'space-between';
                    li.style.marginBottom = '0.5rem';
                    li.innerHTML = `<span>${item.name} x ${item.quantity || 1}</span><span>$${((item.price || 0)*(item.quantity||1)).toFixed(2)}</span>`;
                    summaryItems.appendChild(li);
                });
                summaryTotal.textContent = `Subtotal: $${total.toFixed(2)}`;
            }

            // wire quantity inputs & buttons
            cartContainer.querySelectorAll('input[type="number"]').forEach(inp => {
                inp.addEventListener('change', (ev) => {
                    const i = parseInt(inp.dataset.idx, 10);
                    const val = Math.max(1, parseInt(inp.value, 10) || 1);
                    const cart = loadCart();
                    cart[i].quantity = val;
                    saveCart(cart);
                    renderCart();
                });
            });

            cartContainer.querySelectorAll('.qty-decrease').forEach(b => {
                b.addEventListener('click', () => {
                    const i = parseInt(b.dataset.idx, 10);
                    const cart = loadCart();
                    cart[i].quantity = Math.max(1, (cart[i].quantity || 1) - 1);
                    saveCart(cart);
                    renderCart();
                });
            });

            cartContainer.querySelectorAll('.qty-increase').forEach(b => {
                b.addEventListener('click', () => {
                    const i = parseInt(b.dataset.idx, 10);
                    const cart = loadCart();
                    cart[i].quantity = (cart[i].quantity || 1) + 1;
                    saveCart(cart);
                    renderCart();
                });
            });

            // wire remove buttons
            cartContainer.querySelectorAll('.remove-item').forEach(btn => {
                btn.addEventListener('click', () => {
                    const i = parseInt(btn.dataset.idx, 10);
                    const cart = loadCart();
                    cart.splice(i, 1);
                    saveCart(cart);
                    renderCart();
                });
            });
        }

        renderCart();

        const checkoutForm = document.getElementById('checkout-form');
        // Clear cart
        clearCartBtn && clearCartBtn.addEventListener('click', () => {
            if (!confirm('Clear all items from your bag?')) return;
            localStorage.removeItem(getCartKey());
            updateCartCount();
            renderCart();
        });

        // Checkout button opens checkout form section (requires login)
        checkoutBtn && checkoutBtn.addEventListener('click', () => {
            if (!getCurrentUserEmail()) { location.href = 'login.html'; return; }
            checkoutSection.style.display = '';
            window.scrollTo({ top: checkoutSection.offsetTop - 80, behavior: 'smooth' });
        });
        checkoutForm && checkoutForm.addEventListener('submit', (e) => {
            e.preventDefault();
            // Simple client-side emulation of order placement
            localStorage.removeItem(getCartKey());
            updateCartCount();
            renderCart();
            orderSuccess.style.display = '';
            checkoutSection.style.display = 'none';
        });
    }

    // Mini-cart preview for nav bag link(s)
    function renderMiniCart() {
        const existing = document.querySelector('.mini-cart-panel');
        if (existing) return existing;
        const panel = document.createElement('div');
        panel.className = 'mini-cart-panel';
        const cart = loadCart();
        if (!cart.length) {
            panel.innerHTML = '<div style="padding:0.5rem;">Your bag is empty.</div>';
            document.body.appendChild(panel);
            return panel;
        }
        let subtotal = 0;
        cart.slice(0,5).forEach(item => {
            subtotal += item.price * (item.quantity || 1);
            const row = document.createElement('div');
            row.style.display = 'flex'; row.style.gap = '0.5rem'; row.style.alignItems = 'center'; row.style.marginBottom = '0.5rem';
            row.innerHTML = `<img src="${item.image}" style="width:48px; height:48px; object-fit:cover;"> <div style="flex:1">${item.name} <div style="font-size:0.9rem;color:#666">${item.quantity||1} × $${item.price.toFixed(2)}</div></div>`;
            panel.appendChild(row);
        });
        const foot = document.createElement('div');
        foot.style.marginTop = '0.5rem';
        foot.innerHTML = `<div style="display:flex; justify-content:space-between; font-weight:700;">Subtotal <span>$${subtotal.toFixed(2)}</span></div><div style="margin-top:0.6rem; display:flex; gap:0.5rem;"><a href="cart.html" class="cta-button" style="flex:1;">View bag</a><a href="cart.html#checkout-section" class="cta-button" style="flex:1; background:transparent;">Checkout</a></div>`;
        panel.appendChild(foot);
        document.body.appendChild(panel);
        return panel;
    }

    document.querySelectorAll('.cart').forEach(el => {
        el.addEventListener('click', (ev) => {
            ev.preventDefault();
            const existing = document.querySelector('.mini-cart-panel');
            if (existing) { existing.remove(); return; }
            renderMiniCart();
        });
    });

    // --- Account forms: register, login, profile ---
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('register-name').value.trim();
            const email = document.getElementById('register-email').value.trim().toLowerCase();
            const password = document.getElementById('register-password').value;
            if (!name || !email || !password) return alert('Please fill all fields');
            const users = getUsers();
            if (users.find(u => u.email === email)) return alert('An account with that email already exists');
            const passHash = await hashPassword(password);
            users.push({ email, name, passHash });
            saveUsers(users);
            localStorage.setItem('nexoraCurrentUser', email);
            migrateGuestCartToUser(email);
            updateCartCount();
            renderAccountLink();
            location.href = 'profile.html';
        });
    }

    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value.trim().toLowerCase();
            const password = document.getElementById('login-password').value;
            const users = getUsers();
            const user = users.find(u => u.email === email);
            if (!user) return alert('No account found for that email');
            const passHash = await hashPassword(password);
            if (passHash !== user.passHash) return alert('Incorrect password');
            localStorage.setItem('nexoraCurrentUser', email);
            migrateGuestCartToUser(email);
            updateCartCount();
            renderAccountLink();
            location.href = 'profile.html';
        });
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('nexoraCurrentUser');
            renderAccountLink();
            updateCartCount();
            location.href = 'index.html';
        });
    }

    // Profile page: render account info
    const accountInfo = document.getElementById('account-info');
    if (accountInfo) {
        const email = getCurrentUserEmail();
        if (!email) { location.href = 'login.html'; }
        const users = getUsers();
        const user = users.find(u => u.email === email);
        if (user) {
            accountInfo.innerHTML = `<p><strong>Name:</strong> ${user.name}</p><p><strong>Email:</strong> ${user.email}</p>`;
        }
    }
});
