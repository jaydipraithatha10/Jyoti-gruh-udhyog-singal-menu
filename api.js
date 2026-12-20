
/* =========================================
   JYOTI GRUH UDHYOG - API.JS
   PRODUCT IMAGE + WHATSAPP CART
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
            if (row.some(v => v.trim() !== "")) rows.push(row);
            row = [];
            value = "";
        } else {
            value += ch;
        }
    }

    row.push(value);
    if (row.some(v => v.trim() !== "")) rows.push(row);
    return rows;
}

/* LOAD PRODUCTS */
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

        if (menuContainer) {
            menuContainer.innerHTML =
                '<div class="no-products">⚠️<br><br>Products Loading Failed</div>';
        }
    }
}

/* BUILD MENU */
function buildMenu(csv) {
    const rows = parseCSV(csv);

    if (rows.length <= 1) {
        throw new Error("No product rows found");
    }

    rows.shift();

    const categoryMap = {};

    rows.forEach(cols => {
        if (cols.length < 6) return;

        // GOOGLE SHEET COLUMNS
        // B = Category
        // C = Product
        // D = Weight
        // E = Price
        // F = Status
        // G = Voice Keywords (optional)
        // H = Images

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

/* ESCAPE HTML */
function escapeHTML(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* RENDER MENU */
function renderMenu(search = "") {
    if (!menuContainer) return;

    menuContainer.innerHTML = "";
    let totalProducts = 0;
    const keyword = search.toLowerCase().trim();

    menu.forEach(category => {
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

        const isOpen = openCategories[category.category] === true;

        const section = document.createElement("section");
        section.className = "category";

        let html = `
            <h2 class="category-title"
                onclick="toggleCategory('${escapeHTML(category.category)}')">

                <span>
                    <span id="icon-${escapeHTML(category.category)}">
                        ${isOpen ? "▼" : "▶"}
                    </span>
                    ${escapeHTML(category.category)}
                </span>

                <span class="category-count">
                    (${productGroups.length})
                </span>
            </h2>

            <div id="cat-${escapeHTML(category.category)}"
                 style="display:${isOpen ? "block" : "none"};">
        `;

        productGroups.forEach(products => {
            const firstProduct = products[0];

            html += `
                <div class="product-row">

                    ${
                        firstProduct.image &&
                        /^https?:\/\//i.test(firstProduct.image)
                        ? `
                            <img
                                class="product-image"
                                src="${escapeHTML(firstProduct.image)}"
                                alt="${escapeHTML(firstProduct.name)}"
                                loading="lazy"
                                onerror="this.style.display='none'"
                            >
                          `
                        : ""
                    }

                    <div class="product-name">
                        ${escapeHTML(firstProduct.name)}
                    </div>
            `;

            products.forEach(product => {
                html += `
                    <div class="product-option"
                         data-product-name="${escapeHTML(product.name)}"
                         data-weight="${escapeHTML(product.weight)}">

                        <div class="product-info">
                            ${escapeHTML(product.weight)}
                            &nbsp; • &nbsp;
                            ₹${product.price}
                        </div>

                        <div class="qty-box">

                            <button type="button"
                                class="qty-btn"
                                onclick="event.stopPropagation();changeQty(
                                    '${escapeHTML(category.category)}',
                                    '${escapeHTML(product.name)}',
                                    '${escapeHTML(product.weight)}',
                                    -1
                                )">
                                −
                            </button>

                            <span class="qty">
                                ${product.qty}
                            </span>

                            <button type="button"
                                class="qty-btn"
                                onclick="event.stopPropagation();changeQty(
                                    '${escapeHTML(category.category)}',
                                    '${escapeHTML(product.name)}',
                                    '${escapeHTML(product.weight)}',
                                    1
                                )">
                                +
                            </button>

                        </div>
                    </div>
                `;
            });

            html += `</div>`;
        });

        html += `</div>`;
        section.innerHTML = html;
        menuContainer.appendChild(section);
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

/* SEARCH */
if (searchInput) {
    searchInput.addEventListener("input", function () {
        renderMenu(this.value);
    });
}

/* CHANGE QUANTITY */
function changeQty(categoryName, productName, weight, change) {
    const category = menu.find(c => c.category === categoryName);
    if (!category) return;

    const product = category.products.find(
        p => p.name === productName && p.weight === weight
    );

    if (!product) return;

    product.qty += change;
    if (product.qty < 0) product.qty = 0;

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

    if (cartItems) cartItems.innerText = totalItems;
    if (cartTotal) cartTotal.innerText = "₹" + totalPrice;

    if (cartBar) {
        cartBar.style.display = totalItems > 0 ? "flex" : "none";
    }
}

/* CATEGORY OPEN / CLOSE */
function toggleCategory(category) {
    const box = document.getElementById("cat-" + category);
    const icon = document.getElementById("icon-" + category);

    if (!box) return;

    if (box.style.display === "none") {
        box.style.display = "block";
        if (icon) icon.innerHTML = "▼";
        openCategories[category] = true;
    } else {
        box.style.display = "none";
        if (icon) icon.innerHTML = "▶";
        openCategories[category] = false;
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
const orderBtn = document.getElementById("orderBtn");

if (orderBtn) {
    orderBtn.addEventListener("click", function () {
        let total = 0;
        let message = "🛒 *Jyoti Gruh Udhyog*\n\n";

        menu.forEach(category => {
            let found = false;

            category.products.forEach(product => {
                if (product.qty > 0) {
                    if (!found) {
                        message += "\n📦 *" + category.category + "*\n";
                        found = true;
                    }

                    const amount = product.qty * product.price;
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

    localStorage.setItem("jyotiCart", JSON.stringify(cart));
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

            const product = category.products.find(
                p => p.name === saved.name &&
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
