
/* =========================================
   JYOTI GRUH UDHYOG
   PREMIUM MENU
   EXTRA SMOOTH CATEGORY SCROLL
   WHATSAPP CART
========================================= */

const SHEET_URL =
"https://docs.google.com/spreadsheets/d/e/2PACX-1vStfoYZJzDES0lAav3gzVi4hHMrr-g-vu6oHbAecwVN7-j5ZfyZCE4wy5qE8oaH0fSw14Y97pHMmUrU/pub?gid=1327834650&single=true&output=csv";

const CART_KEY = "jyotiCart";

let menu = [];
let openCategories = {};
let categorySwitching = false;

const menuContainer = document.getElementById("menuContainer");
const searchInput = document.getElementById("searchInput");
const loader = document.getElementById("loader");
const cartBar = document.getElementById("cartBar");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const orderBtn = document.getElementById("orderBtn");


/* =========================================
   ESCAPE HTML
========================================= */

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =========================================
   CSV PARSER
========================================= */

function parseCSV(text) {
    const rows = [];
    let row = [];
    let value = "";
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];

        if (ch === '"') {
            if (quoted && text[i + 1] === '"') {
                value += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (ch === "," && !quoted) {
            row.push(value);
            value = "";
        } else if ((ch === "\n" || ch === "\r") && !quoted) {
            if (ch === "\r" && text[i + 1] === "\n") i++;

            row.push(value);

            if (row.some(v => v.trim() !== "")) {
                rows.push(row);
            }

            row = [];
            value = "";
        } else {
            value += ch;
        }
    }

    row.push(value);

    if (row.some(v => v.trim() !== "")) {
        rows.push(row);
    }

    return rows;
}


/* =========================================
   LOAD PRODUCTS
========================================= */

async function loadProducts() {
    try {
        if (loader) loader.style.display = "flex";

        const response = await fetch(SHEET_URL, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Google Sheet loading failed");
        }

        const csv = await response.text();

        buildMenu(csv);

    } catch (error) {
        console.error("Loading Error:", error);

        if (loader) loader.style.display = "none";

        if (menuContainer) {
            menuContainer.innerHTML = `
                <div class="no-products">
                    ⚠️<br><br>Products Loading Failed
                </div>
            `;
        }
    }
}


/* =========================================
   BUILD MENU
========================================= */

function buildMenu(csv) {
    const rows = parseCSV(csv);

    if (rows.length <= 1) {
        throw new Error("No products found");
    }

    rows.shift();

    const categoryMap = {};

    rows.forEach(cols => {
        if (cols.length < 6) return;

        const category = (cols[1] || "").trim();
        const name = (cols[2] || "").trim();
        const weight = (cols[3] || "").trim();
        const price = Number((cols[4] || "").trim());
        const status = (cols[5] || "").trim();
        const image = (cols[7] || "").trim();

        const voiceKeywords = (cols[6] || "")
            .toLowerCase()
            .split("|")
            .map(k => k.trim())
            .filter(Boolean);

        if (!category || !name) return;
        if (status.toLowerCase() !== "active") return;

        if (!categoryMap[category]) {
            categoryMap[category] = [];
        }

        categoryMap[category].push({
            name,
            weight,
            price: Number.isFinite(price) ? price : 0,
            image,
            voiceKeywords,
            qty: 0
        });
    });

    menu = Object.keys(categoryMap).map(category => ({
        category,
        products: categoryMap[category]
    }));

    restoreCart();

    if (loader) loader.style.display = "none";

    renderMenu();
    updateCart();
}


/* =========================================
   GROUP PRODUCTS
========================================= */

function groupProducts(products) {
    const groups = {};

    products.forEach(product => {
        const key = product.name.toLowerCase().trim();

        if (!groups[key]) {
            groups[key] = [];
        }

        groups[key].push(product);
    });

    return Object.values(groups);
}


/* =========================================
   CREATE PRODUCT CARD
========================================= */

function createProductCard(products, categoryIndex) {
    const first = products[0];

    const card = document.createElement("div");
    card.className = "product-row";

    let html = "";

    if (first.image && /^https?:\/\//i.test(first.image)) {
        html += `
            <img
                class="product-image"
                src="${escapeHTML(first.image)}"
                alt="${escapeHTML(first.name)}"
                loading="lazy"
                onerror="this.style.display='none'"
            >
        `;
    }

    html += `
        <div class="product-name">
            ${escapeHTML(first.name)}
        </div>
    `;

    products.forEach(product => {
        html += `
            <div class="product-option">

                <div class="product-info">
                    ${escapeHTML(product.weight)}
                    &nbsp; • &nbsp;
                    ₹${product.price}
                </div>

                <div class="qty-box">

                    <button type="button"
                        class="qty-btn"
                        data-category="${categoryIndex}"
                        data-name="${encodeURIComponent(product.name)}"
                        data-weight="${encodeURIComponent(product.weight)}"
                        data-change="-1">−</button>

                    <span class="qty">${product.qty}</span>

                    <button type="button"
                        class="qty-btn"
                        data-category="${categoryIndex}"
                        data-name="${encodeURIComponent(product.name)}"
                        data-weight="${encodeURIComponent(product.weight)}"
                        data-change="1">+</button>

                </div>
            </div>
        `;
    });

    card.innerHTML = html;

    card.querySelectorAll(".qty-btn").forEach(button => {
        button.addEventListener("click", function() {
            changeQty(
                Number(this.dataset.category),
                decodeURIComponent(this.dataset.name),
                decodeURIComponent(this.dataset.weight),
                Number(this.dataset.change),
                this
            );
        });
    });

    return card;
}


/* =========================================
   RENDER MENU
========================================= */

function renderMenu(search = "") {
    if (!menuContainer) return;

    menuContainer.innerHTML = "";

    const keyword = search.toLowerCase().trim();

    let totalProducts = 0;

    const visibleCategories = menu.map((category, index) => {
        const filtered = category.products.filter(product =>
            product.name.toLowerCase().includes(keyword) ||
            category.category.toLowerCase().includes(keyword) ||
            product.weight.toLowerCase().includes(keyword) ||
            product.price.toString().includes(keyword)
        );

        return {
            category,
            index,
            groups: groupProducts(filtered)
        };
    }).filter(item => item.groups.length > 0);

    visibleCategories.forEach(item => {
        totalProducts += item.groups.length;
    });

    if (keyword === "") {
        const selectedIndex = Object.keys(openCategories)
            .find(key => openCategories[key] === true);

        if (selectedIndex !== undefined) {
            visibleCategories.sort((a, b) => {
                if (a.index === Number(selectedIndex)) return -1;
                if (b.index === Number(selectedIndex)) return 1;
                return a.index - b.index;
            });
        }
    }

    visibleCategories.forEach(item => {
        const isOpen =
            keyword !== "" ||
            openCategories[item.index] === true;

        const tile = document.createElement("div");

        tile.className = "category-title";
        tile.dataset.categoryIndex = item.index;

        if (isOpen && keyword === "") {
            tile.classList.add("category-active");
            tile.style.gridColumn = "1 / -1";
        }

        tile.innerHTML = `
            <span class="category-name">
                ${escapeHTML(item.category.category)}
            </span>

            <span class="category-count">
                (${item.groups.length})
            </span>
        `;

        tile.addEventListener("click", () => {
            toggleCategory(item.index);
        });

        menuContainer.appendChild(tile);

        if (isOpen) {
            const section = document.createElement("section");

            section.className = "category-products";
            section.style.gridColumn = "1 / -1";
            section.style.width = "100%";

            item.groups.forEach(products => {
                section.appendChild(
                    createProductCard(products, item.index)
                );
            });

            menuContainer.appendChild(section);
        }
    });

    const countElement = document.getElementById("productCount");

    if (countElement) {
        countElement.innerText = totalProducts;
    }

    if (totalProducts === 0) {
        menuContainer.innerHTML = `
            <div class="no-products">
                🔍<br><br>No Products Found
            </div>
        `;
    }
}


/* =========================================
   SEARCH
========================================= */

if (searchInput) {
    searchInput.addEventListener("input", function() {
        renderMenu(this.value);
    });
}


/* =========================================
   EXTRA SMOOTH SCROLL
========================================= */

function smoothScrollTo(targetY, duration = 1200) {
    return new Promise(resolve => {
        const startY = window.scrollY;
        const distance = targetY - startY;

        if (Math.abs(distance) < 3) {
            window.scrollTo(0, targetY);
            resolve();
            return;
        }

        const startTime = performance.now();

        function step(now) {
            const progress = Math.min(
                (now - startTime) / duration,
                1
            );

            const eased =
                progress < 0.5
                    ? 4 * progress * progress * progress
                    : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            window.scrollTo(
                0,
                startY + distance * eased
            );

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                resolve();
            }
        }

        requestAnimationFrame(step);
    });
}


/* =========================================
   CATEGORY SWITCH
   CLOSE → SCROLL → OPEN
========================================= */

async function toggleCategory(index) {
    if (categorySwitching) return;

    const keyword = searchInput
        ? searchInput.value.trim()
        : "";

    if (keyword) {
        openCategories = {};
        renderMenu(keyword);
        return;
    }

    const wasOpen = openCategories[index] === true;

    if (wasOpen) {
        openCategories = {};
        renderMenu();
        return;
    }

    categorySwitching = true;

    try {
        const oldTile = menuContainer.querySelector(
            ".category-title.category-active"
        );

        const oldSection = menuContainer.querySelector(
            ".category-products"
        );

        /* CLOSE OLD CATEGORY */

        if (oldTile) {
            oldTile.classList.add("category-closing");

            if (oldSection) {
                oldSection.classList.add("products-closing");
            }

            await new Promise(resolve => {
                setTimeout(resolve, 450);
            });
        }

        /* SHOW ALL CATEGORIES CLOSED */

        openCategories = {};
        renderMenu();

        /* FIND NEW CATEGORY */

        const targetTile = menuContainer.querySelector(
            `.category-title[data-category-index="${index}"]`
        );

        if (!targetTile) return;

        /* SCROLL BEFORE OPEN */

        const rect = targetTile.getBoundingClientRect();

        const targetY =
            window.scrollY + rect.top - 20;

        await smoothScrollTo(
            Math.max(0, targetY),
            1200
        );

        /* OPEN NEW CATEGORY AFTER SCROLL */

        openCategories[index] = true;
        renderMenu();

    } catch (error) {
        console.error("Category Animation Error:", error);

    } finally {
        categorySwitching = false;
    }
}


/* =========================================
   CHANGE QUANTITY
   NO MENU RE-RENDER
========================================= */

function changeQty(
    categoryIndex,
    productName,
    weight,
    change,
    clickedButton
) {
    const category = menu[categoryIndex];

    if (!category) return;

    const product = category.products.find(p =>
        p.name === productName &&
        p.weight === weight
    );

    if (!product) return;

    product.qty = Math.max(0, product.qty + change);

    saveCart();
    updateCart();

    const option = clickedButton
        ? clickedButton.closest(".product-option")
        : null;

    if (option) {
        const qtyElement = option.querySelector(".qty");

        if (qtyElement) {
            qtyElement.innerText = product.qty;
        }
    }
}


/* =========================================
   UPDATE CART
========================================= */

function updateCart() {
    let totalItems = 0;
    let totalPrice = 0;

    menu.forEach(category => {
        category.products.forEach(product => {
            if (product.qty > 0) {
                totalItems += product.qty;
                totalPrice += product.qty * product.price;
            }
        });
    });

    if (cartItems) {
        cartItems.innerText = totalItems;
    }

    if (cartTotal) {
        cartTotal.innerText = "₹" + totalPrice;
    }

    if (cartBar) {
        cartBar.style.display =
            totalItems > 0 ? "flex" : "none";
    }
}


/* =========================================
   REVIEW
========================================= */

function sendReview(review) {
    const message = `નમસ્તે 🙏

મારો અભિપ્રાય:

${review}

આભાર.`;

    window.open(
        "https://wa.me/919712149344?text=" +
        encodeURIComponent(message),
        "_blank"
    );
}


/* =========================================
   WHATSAPP ORDER
========================================= */

if (orderBtn) {
    orderBtn.addEventListener("click", function() {
        let total = 0;

        let message =
            "🛒 *Jyoti Gruh Udhyog*\n\n";

        menu.forEach(category => {
            let found = false;

            category.products.forEach(product => {
                if (product.qty > 0) {
                    if (!found) {
                        message +=
                            "\n📦 *" +
                            category.category +
                            "*\n";

                        found = true;
                    }

                    const amount =
                        product.qty * product.price;

                    total += amount;

                    message +=
                        "• " + product.name + "\n" +
                        product.weight + " × " +
                        product.qty + " = ₹" +
                        amount + "\n";
                }
            });
        });

        if (total === 0) {
            alert("Please add product.");
            return;
        }

        message += "\n━━━━━━━━━━━━━━\n";
        message += "💰 Total : ₹" + total;

        window.open(
            "https://wa.me/919712149344?text=" +
            encodeURIComponent(message),
            "_blank"
        );

        menu.forEach(category => {
            category.products.forEach(product => {
                product.qty = 0;
            });
        });

        localStorage.removeItem(CART_KEY);

        updateCart();

        openCategories = {};
        renderMenu();
    });
}


/* =========================================
   SAVE CART
========================================= */

function saveCart() {
    const cart = [];

    menu.forEach(category => {
        category.products.forEach(product => {
            if (product.qty > 0) {
                cart.push({
                    category: category.category,
                    name: product.name,
                    weight: product.weight,
                    qty: product.qty
                });
            }
        });
    });

    localStorage.setItem(
        CART_KEY,
        JSON.stringify(cart)
    );
}


/* =========================================
   RESTORE CART
========================================= */

function restoreCart() {
    const savedCart = localStorage.getItem(CART_KEY);

    if (!savedCart) return;

    try {
        const cart = JSON.parse(savedCart);

        if (!Array.isArray(cart)) return;

        cart.forEach(saved => {
            const category = menu.find(
                c => c.category === saved.category
            );

            if (!category) return;

            const product = category.products.find(p =>
                p.name === saved.name &&
                p.weight === saved.weight
            );

            if (product) {
                product.qty = Math.max(
                    0,
                    Number(saved.qty) || 0
                );
            }
        });

    } catch (error) {
        console.error("Cart Restore Error:", error);
        localStorage.removeItem(CART_KEY);
    }
}


/* =========================================
   START
========================================= */

loadProducts();
