
/* =========================================
   JYOTI GRUH UDHYOG
   PREMIUM MENU + FULL WIDTH PRODUCTS
   WHATSAPP CART SYSTEM
========================================= */

const SHEET_URL =
"https://docs.google.com/spreadsheets/d/e/2PACX-1vStfoYZJzDES0lAav3gzVi4hHMrr-g-vu6oHbAecwVN7-j5ZfyZCE4wy5qE8oaH0fSw14Y97pHMmUrU/pub?gid=1327834650&single=true&output=csv";

let menu = [];
let openCategories = {};

const menuContainer = document.getElementById("menuContainer");
const searchInput = document.getElementById("searchInput");
const loader = document.getElementById("loader");
const cartBar = document.getElementById("cartBar");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const orderBtn = document.getElementById("orderBtn");

/* CSV PARSER */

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

/* ESCAPE HTML */

function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* LOAD PRODUCTS */

async function loadProducts() {
    try {
        if (loader) loader.style.display = "flex";

        const response = await fetch(SHEET_URL, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Sheet loading failed");
        }

        const csv = await response.text();

        buildMenu(csv);

    } catch (error) {
        console.error(error);

        if (loader) loader.style.display = "none";

        if (menuContainer) {
            menuContainer.innerHTML = `
                <div class="no-products">
                    ⚠️<br><br>
                    Products Loading Failed
                </div>
            `;
        }
    }
}

/* BUILD MENU */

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
            price: isNaN(price) ? 0 : price,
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

/* START */

loadProducts();

/* GROUP PRODUCTS BY NAME */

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

/* CREATE PRODUCT CARD */

function createProductCard(products, categoryIndex) {

    const first = products[0];

    const card = document.createElement("div");

    card.className = "product-row";

    let html = "";

    /* PRODUCT IMAGE */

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

    /* PRODUCT NAME */

    html += `
        <div class="product-name">
            ${escapeHTML(first.name)}
        </div>
    `;

    /* WEIGHT AND PRICE OPTIONS */

    products.forEach(product => {

        html += `
            <div class="product-option">

                <div class="product-info">
                    ${escapeHTML(product.weight)}
                    &nbsp; • &nbsp;
                    ₹${product.price}
                </div>

                <div class="qty-box">

                    <button
                        type="button"
                        class="qty-btn"
                        data-category="${categoryIndex}"
                        data-name="${encodeURIComponent(product.name)}"
                        data-weight="${encodeURIComponent(product.weight)}"
                        data-change="-1"
                    >−</button>

                    <span class="qty">${product.qty}</span>

                    <button
                        type="button"
                        class="qty-btn"
                        data-category="${categoryIndex}"
                        data-name="${encodeURIComponent(product.name)}"
                        data-weight="${encodeURIComponent(product.weight)}"
                        data-change="1"
                    >+</button>

                </div>

            </div>
        `;

    });

    card.innerHTML = html;

    /* QUANTITY BUTTON EVENTS */

    card.querySelectorAll(".qty-btn").forEach(button => {

        button.addEventListener("click", function() {

            changeQty(
                Number(this.dataset.category),
                decodeURIComponent(this.dataset.name),
                decodeURIComponent(this.dataset.weight),
                Number(this.dataset.change)
            );

        });

    });

    return card;
}

/* RENDER MENU */

function renderMenu(search = "") {

    if (!menuContainer) return;

    menuContainer.innerHTML = "";

    const keyword = search.toLowerCase().trim();

    let totalProducts = 0;

    const visibleCategories = menu.map((category, index) => {

        const filtered = category.products.filter(product => {

            return (
                product.name.toLowerCase().includes(keyword) ||
                category.category.toLowerCase().includes(keyword) ||
                product.weight.toLowerCase().includes(keyword) ||
                product.price.toString().includes(keyword)
            );

        });

        return {
            category,
            index,
            groups: groupProducts(filtered)
        };

    }).filter(item => item.groups.length > 0);

    visibleCategories.forEach(item => {
        totalProducts += item.groups.length;
    });

    /* CATEGORY ROWS - TWO COLUMNS */

    for (let i = 0; i < visibleCategories.length; i += 2) {

        const pair = visibleCategories.slice(i, i + 2);

        const row = document.createElement("div");

        row.className = "category-row";

        pair.forEach(item => {

            const tile = document.createElement("div");

            tile.className = "category-title category-tile";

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

            row.appendChild(tile);

        });

        menuContainer.appendChild(row);

        /* PRODUCTS - FULL SCREEN WIDTH */

        pair.forEach(item => {

            if (
                keyword === "" &&
                openCategories[item.index] !== true
            ) {
                return;
            }

            const section = document.createElement("section");

            section.className = "category-products";

            section.style.display = "block";
            section.style.width = "100%";
            section.style.maxWidth = "100%";

            item.groups.forEach(products => {

                section.appendChild(
                    createProductCard(products, item.index)
                );

            });

            menuContainer.appendChild(section);

        });

    }

    /* PRODUCT COUNT */

    const countElement = document.getElementById("productCount");

    if (countElement) {
        countElement.innerText = totalProducts;
    }

    /* NO PRODUCTS */

    if (totalProducts === 0) {

        menuContainer.innerHTML = `
            <div class="no-products">
                🔍<br><br>
                No Products Found
            </div>
        `;

    }
}

/* SEARCH */

if (searchInput) {

    searchInput.addEventListener("input", function() {

        renderMenu(this.value);

    });

}

/* CATEGORY OPEN / CLOSE */

function toggleCategory(index) {

    openCategories[index] =
        openCategories[index] !== true;

    renderMenu(searchInput ? searchInput.value : "");

}

/* CHANGE QUANTITY */

function changeQty(categoryIndex, productName, weight, change) {

    const category = menu[categoryIndex];

    if (!category) return;

    const product = category.products.find(p =>
        p.name === productName &&
        p.weight === weight
    );

    if (!product) return;

    product.qty += change;

    if (product.qty < 0) {
        product.qty = 0;
    }

    saveCart();

    updateCart();

    renderMenu(searchInput ? searchInput.value : "");

}

/* UPDATE CART */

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

/* REVIEW */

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

/* WHATSAPP ORDER */

if (orderBtn) {

    orderBtn.addEventListener("click", function() {

        let total = 0;

        let message = "🛒 *Jyoti Gruh Udhyog*\n\n";

        menu.forEach(category => {

            let found = false;

            category.products.forEach(product => {

                if (product.qty > 0) {

                    if (!found) {

                        message +=
                            "\n📦 *" + category.category + "*\n";

                        found = true;

                    }

                    const amount = product.qty * product.price;

                    total += amount;

                    message +=
                        "• " + product.name + "\n" +
                        product.weight + " × " +
                        product.qty + " = ₹" + amount + "\n";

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

        /* CLEAR CART AFTER ORDER */

        menu.forEach(category => {

            category.products.forEach(product => {

                product.qty = 0;

            });

        });

        localStorage.removeItem("jyotiCart");

        updateCart();

        openCategories = {};

        renderMenu();

    });

}

/* SAVE CART */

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
        "jyotiCart",
        JSON.stringify(cart)
    );

}

/* RESTORE CART */

function restoreCart() {

    const savedCart = localStorage.getItem("jyotiCart");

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

        localStorage.removeItem("jyotiCart");

    }

}
