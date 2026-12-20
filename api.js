
/* =========================================
   JYOTI GRUH UDHYOG
   PREMIUM MENU + WHATSAPP CART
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

/* =========================================
   FINAL DESIGN CSS
========================================= */

const style = document.createElement("style");

style.textContent = `
#menuContainer {
    display: block !important;
    width: 100% !important;
    padding: 16px !important;
}

.category-grid {
    display: grid !important;
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 12px !important;
    width: 100% !important;
    align-items: stretch !important;
}

.category-tile {
    min-width: 0 !important;
    width: 100% !important;
    min-height: 90px !important;
    display: flex !important;
    justify-content: space-between !important;
    align-items: center !important;
    gap: 5px !important;
    padding: 12px 8px !important;
    margin: 0 !important;
    text-align: center !important;
    cursor: pointer;
}

.category-name {
    flex: 1 !important;
    text-align: center !important;
    line-height: 1.3 !important;
    overflow-wrap: anywhere !important;
}

.category-count {
    flex-shrink: 0 !important;
}

.all-products {
    display: block !important;
    width: 100% !important;
    margin-top: 20px !important;
}

.category-products {
    display: none;
    width: 100% !important;
}

.product-row {
    display: block !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 15px 0 !important;
    padding: 18px 12px !important;
    text-align: center !important;
}

.product-row img.product-image {
    display: block !important;
    width: 150px !important;
    max-width: 100% !important;
    height: auto !important;
    margin: 0 auto 12px !important;
    object-fit: contain !important;
}

.product-name {
    text-align: center !important;
}

.product-option {
    text-align: center !important;
}

.qty-box {
    justify-content: center !important;
}

@media(max-width:380px) {
    .category-tile {
        min-height: 85px !important;
        padding: 10px 5px !important;
        font-size: 13px !important;
    }

    .category-count {
        font-size: 11px !important;
        padding: 4px 7px !important;
    }
}
`;

document.head.appendChild(style);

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
            throw new Error("Google Sheet could not be loaded");
        }

        const csv = await response.text();

        buildMenu(csv);

    } catch (error) {
        console.error("Jyoti Products Error:", error);

        if (loader) loader.style.display = "none";

        menuContainer.innerHTML = `
            <div class="no-products">
                ⚠️<br><br>
                Products Loading Failed
            </div>
        `;
    }
}

/* =========================================
   BUILD MENU
========================================= */

function buildMenu(csv) {
    const rows = parseCSV(csv);

    if (rows.length <= 1) {
        throw new Error("No product rows found");
    }

    rows.shift();

    const categoryMap = {};

    rows.forEach(cols => {
        if (cols.length < 6) return;

        // B = Category
        // C = Product
        // D = Weight
        // E = Price
        // F = Status
        // G = Voice Keywords
        // H = Product Image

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

        const product = {
            name,
            weight,
            price: isNaN(price) ? 0 : price,
            status,
            image,
            voiceKeywords,
            qty: 0
        };

        if (!categoryMap[category]) {
            categoryMap[category] = [];
        }

        categoryMap[category].push(product);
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
   RENDER MENU
========================================= */

function renderMenu(search = "") {
    if (!menuContainer) return;

    menuContainer.innerHTML = "";

    const keyword = search.toLowerCase().trim();

    let totalProducts = 0;

    const categoryGrid = document.createElement("div");
    categoryGrid.className = "category-grid";

    const productsContainer = document.createElement("div");
    productsContainer.className = "all-products";

    menu.forEach((category, index) => {

        const filteredProducts = category.products.filter(product =>
            product.name.toLowerCase().includes(keyword) ||
            category.category.toLowerCase().includes(keyword) ||
            product.weight.toLowerCase().includes(keyword) ||
            product.price.toString().includes(keyword)
        );

        if (filteredProducts.length === 0) return;

        const grouped = {};

        filteredProducts.forEach(product => {
            const key = product.name.toLowerCase().trim();

            if (!grouped[key]) grouped[key] = [];

            grouped[key].push(product);
        });

        const productGroups = Object.values(grouped);

        totalProducts += productGroups.length;

        /* CATEGORY TILE */

        const tile = document.createElement("div");
        tile.className = "category-title category-tile";

        tile.innerHTML = `
            <span class="category-name">
                ${escapeHTML(category.category)}
            </span>

            <span class="category-count">
                (${productGroups.length})
            </span>
        `;

        const isOpen =
            keyword !== "" ||
            openCategories[index] === true;

        tile.addEventListener("click", function() {
            toggleCategory(index);
        });

        categoryGrid.appendChild(tile);

        /* PRODUCT SECTION */

        const section = document.createElement("section");

        section.className = "category-products";
        section.style.display = isOpen ? "block" : "none";

        productGroups.forEach(products => {

            const firstProduct = products[0];

            const card = document.createElement("div");
            card.className = "product-row";

            let html = "";

            if (
                firstProduct.image &&
                /^https?:\/\//i.test(firstProduct.image)
            ) {
                html += `
                    <img
                        class="product-image"
                        src="${escapeHTML(firstProduct.image)}"
                        alt="${escapeHTML(firstProduct.name)}"
                        loading="lazy"
                        onerror="this.style.display='none'"
                    >
                `;
            }

            html += `
                <div class="product-name">
                    ${escapeHTML(firstProduct.name)}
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
                                data-category="${index}"
                                data-name="${encodeURIComponent(product.name)}"
                                data-weight="${encodeURIComponent(product.weight)}"
                                data-change="-1">
                                −
                            </button>

                            <span class="qty">
                                ${product.qty}
                            </span>

                            <button type="button"
                                class="qty-btn"
                                data-category="${index}"
                                data-name="${encodeURIComponent(product.name)}"
                                data-weight="${encodeURIComponent(product.weight)}"
                                data-change="1">
                                +
                            </button>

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
                        Number(this.dataset.change)
                    );
                });
            });

            section.appendChild(card);
        });

        productsContainer.appendChild(section);
    });

    menuContainer.appendChild(categoryGrid);
    menuContainer.appendChild(productsContainer);

    const countElement =
        document.getElementById("productCount");

    if (countElement) {
        countElement.innerText = totalProducts;
    }

    if (totalProducts === 0) {
        menuContainer.innerHTML = `
            <div class="no-products">
                🔍<br><br>
                No Products Found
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
   CATEGORY OPEN / CLOSE
========================================= */

function toggleCategory(index) {
    openCategories[index] =
        openCategories[index] !== true;

    renderMenu(searchInput ? searchInput.value : "");
}

/* =========================================
   CHANGE QUANTITY
========================================= */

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

const orderBtn = document.getElementById("orderBtn");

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

        localStorage.removeItem("jyotiCart");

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
        "jyotiCart",
        JSON.stringify(cart)
    );
}

/* =========================================
   RESTORE CART
========================================= */

function restoreCart() {
    const savedCart =
        localStorage.getItem("jyotiCart");

    if (!savedCart) return;

    try {
        const cart = JSON.parse(savedCart);

        if (!Array.isArray(cart)) return;

        cart.forEach(saved => {

            const category = menu.find(
                c => c.category === saved.category
            );

            if (!category) return;

            const product = category.products.find(
                p =>
                    p.name === saved.name &&
                    p.weight === saved.weight
            );

            if (product) {
                product.qty = Number(saved.qty) || 0;
            }

        });

    } catch (error) {
        console.error("Cart Restore Error:", error);

        localStorage.removeItem("jyotiCart");
    }
}
