
/* =========================================
   JYOTI GRUH UDHYOG
   CLEAN API.JS V7
   ========================================= */

/* ---------- SETTINGS ---------- */

const SHEET_URL =
"https://docs.google.com/spreadsheets/d/e/2PACX-1vStfoYZJzDES0lAav3gzVi4hHMrr-g-vu6oHbAecwVN7-j5ZfyZCE4wy5qE8oaH0fSw14Y97pHMmUrU/pub?gid=1327834650&single=true&output=csv";

const WHATSAPP_NUMBER = "919712149344";

const menuContainer = document.getElementById("menuContainer");
const searchInput = document.getElementById("searchInput");
const loader = document.getElementById("loader");
const cartBar = document.getElementById("cartBar");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const productCount = document.getElementById("productCount");
const voiceBtn = document.getElementById("voiceBtn");
const voiceResult = document.getElementById("voiceResult");

let menu = [];
let openCategoryIndex = -1;
let searchTimer = null;

let cart = {};

try {
    cart = JSON.parse(localStorage.getItem("jyoti_cart") || "{}");
} catch(error) {
    cart = {};
}

/* ---------- CSV PARSER ---------- */

function parseCSV(csv) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;

    for(let i = 0; i < csv.length; i++) {
        const ch = csv[i];
        const next = csv[i + 1];

        if(ch === '"' && quoted && next === '"') {
            cell += '"';
            i++;
        }
        else if(ch === '"') {
            quoted = !quoted;
        }
        else if(ch === "," && !quoted) {
            row.push(cell.trim());
            cell = "";
        }
        else if((ch === "\n" || ch === "\r") && !quoted) {
            if(ch === "\r" && next === "\n") i++;

            row.push(cell.trim());

            if(row.some(v => v !== "")) rows.push(row);

            row = [];
            cell = "";
        }
        else {
            cell += ch;
        }
    }

    if(cell !== "" || row.length) {
        row.push(cell.trim());
        if(row.some(v => v !== "")) rows.push(row);
    }

    return rows;
}

/* ---------- LOAD PRODUCTS ---------- */

async function loadProducts() {
    try {
        if(loader) loader.style.display = "flex";

        const response = await fetch(
            SHEET_URL + "&_=" + Date.now(),
            { cache: "no-store" }
        );

        if(!response.ok) throw new Error("Google Sheet Error");

        const csv = await response.text();
        const rows = parseCSV(csv);

        const categoryMap = new Map();

        rows.slice(1).forEach(cols => {
            if(cols.length < 6) return;

            const category = cols[1] || "";
            const name = cols[2] || "";
            const weight = cols[3] || "";
            const price = Number(cols[4]) || 0;
            const status = (cols[5] || "").trim().toLowerCase();
            const voiceKeywords = cols[6] || "";

            if(status !== "active") return;
            if(!category || !name) return;

            if(!categoryMap.has(category)) {
                categoryMap.set(category, []);
            }

            const key = category + "||" + name + "||" + weight;

            categoryMap.get(category).push({
                name,
                weight,
                price,
                voiceKeywords,
                key,
                qty: Number(cart[key]) || 0
            });
        });

        menu = Array.from(categoryMap, ([category, products]) => ({
            category,
            products
        }));

        if(loader) loader.style.display = "none";

        renderMenu();
        updateCart();

    } catch(error) {
        console.error("Product loading error:", error);

        if(loader) loader.style.display = "none";

        if(menuContainer) {
            menuContainer.innerHTML = `
                <div class="no-products">
                    ⚠️<br><br>
                    Products Loading Failed
                </div>
            `;
        }
    }
}

/* ---------- HTML SAFETY ---------- */

function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

/* ---------- RENDER MENU ---------- */

function renderMenu(search = "") {
    if(!menuContainer) return;

    menuContainer.innerHTML = "";

    const keyword = search.trim().toLowerCase();
    let totalProducts = 0;

    menu.forEach((category, index) => {
        const products = category.products.filter(product => {
            const text = (
                category.category + " " +
                product.name + " " +
                product.weight + " " +
                product.price + " " +
                product.voiceKeywords
            ).toLowerCase();

            return text.includes(keyword);
        });

        if(!products.length) return;

        totalProducts += products.length;

        const isOpen = keyword
            ? true
            : index === openCategoryIndex;

        const section = document.createElement("section");
        section.className = "category";

        let html = `
            <h2
                class="category-title"
                onclick="toggleCategory(${index})"
            >
                <span>
                    <span id="icon-${index}">
                        ${isOpen ? "▼" : "▶"}
                    </span>
                    ${safeText(category.category)}
                </span>

                <span class="category-count">
                    ${products.length}
                </span>
            </h2>

            <div
                id="cat-${index}"
                style="display:${isOpen ? "block" : "none"}"
            >
        `;

        products.forEach(product => {
            html += `
                <div class="product-row">

                    <div class="product-name">
                        ${safeText(product.name)}
                    </div>

                    <div class="product-info">
                        ${safeText(product.weight)}
                        • ₹${product.price}
                    </div>

                    <div class="qty-box">

                        <button class="qty-btn"
                            onclick="changeQty(${index},'${safeText(product.key)}',-1)">
                            −
                        </button>

                        <span class="qty" id="qty-${productId(product.key)}">
                            ${product.qty}
                        </span>

                        <button class="qty-btn"
                            onclick="changeQty(${index},'${safeText(product.key)}',1)">
                            +
                        </button>

                    </div>
                </div>
            `;
        });

        html += `</div>`;

        section.innerHTML = html;
        menuContainer.appendChild(section);
    });

    if(productCount) {
        productCount.innerText = totalProducts;
    }

    if(totalProducts === 0) {
        menuContainer.innerHTML = `
            <div class="no-products">
                🔍<br><br>
                No Products Found
            </div>
        `;
    }
}

/* ---------- PRODUCT ID ---------- */

function productId(key) {
    return Array.from(key).reduce(
        (hash, char) => ((hash * 31) + char.charCodeAt(0)) >>> 0,
        0
    );
}

/* ---------- SMOOTH SCROLL ---------- */

function smoothScrollTo(targetY, duration = 1200) {
    const startY = window.scrollY;
    const distance = targetY - startY;
    const startTime = performance.now();

    function animate(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        const ease = progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;

        window.scrollTo(0, startY + distance * ease);

        if(progress < 1) {
            requestAnimationFrame(animate);
        }
    }

    requestAnimationFrame(animate);
}

/* ---------- CATEGORY TOGGLE ---------- */

function toggleCategory(index) {
    const box = document.getElementById("cat-" + index);

    if(!box) return;

    const search = searchInput ? searchInput.value : "";

    if(search.trim()) {
        openCategoryIndex = index;
        renderMenu(search);
        return;
    }

    if(openCategoryIndex === index) {
        openCategoryIndex = -1;
        renderMenu(search);
        return;
    }

    openCategoryIndex = index;
    renderMenu(search);

    setTimeout(() => {
        const heading = menuContainer.querySelectorAll(".category-title")[0];

        const section = menuContainer.children[index];

        if(!section) return;

        const title = section.querySelector(".category-title");

        if(!title) return;

        const rect = title.getBoundingClientRect();

        const targetY = window.scrollY + rect.top - 15;

        smoothScrollTo(targetY, 1200);

    }, 80);
}

/* ---------- CART ---------- */

function saveCart() {
    try {
        localStorage.setItem("jyoti_cart", JSON.stringify(cart));
    } catch(error) {
        console.warn("Cart save error:", error);
    }
}

function changeQty(categoryIndex, key, change) {
    const category = menu[categoryIndex];
    if(!category) return;

    const product = category.products.find(p => p.key === key);
    if(!product) return;

    product.qty = Math.max(0, product.qty + change);

    cart[key] = product.qty;

    if(product.qty === 0) delete cart[key];

    saveCart();
    updateCart();

    const qtyElement = document.getElementById("qty-" + productId(key));

    if(qtyElement) {
        qtyElement.innerText = product.qty;
    }
}

/* ---------- UPDATE CART ---------- */

function updateCart() {
    let totalItems = 0;
    let totalPrice = 0;

    menu.forEach(category => {
        category.products.forEach(product => {
            totalItems += product.qty;
            totalPrice += product.qty * product.price;
        });
    });

    if(cartItems) cartItems.innerText = totalItems;
    if(cartTotal) cartTotal.innerText = "₹" + totalPrice;

    if(cartBar) {
        cartBar.style.display = totalItems > 0 ? "flex" : "none";
    }
}

/* ---------- SEARCH ---------- */

if(searchInput) {
    searchInput.addEventListener("input", function() {
        clearTimeout(searchTimer);

        searchTimer = setTimeout(() => {
            openCategoryIndex = -1;
            renderMenu(this.value);
        }, 180);
    });
}

/* ---------- WHATSAPP ORDER ---------- */

function placeOrder() {
    let total = 0;

    let message = "🛒 *Jyoti Gruh Udhyog*\n\n";

    menu.forEach(category => {
        let hasItems = false;

        category.products.forEach(product => {
            if(product.qty <= 0) return;

            if(!hasItems) {
                message += "📦 *" + category.category + "*\n";
                hasItems = true;
            }

            const amount = product.qty * product.price;
            total += amount;

            message +=
                "• " + product.name + "\n" +
                product.weight + " × " + product.qty +
                " = ₹" + amount + "\n";
        });

        if(hasItems) message += "\n";
    });

    if(total === 0) {
        alert("Please add product.");
        return;
    }

    message += "━━━━━━━━━━━━━━\n";
    message += "💰 Total: ₹" + total;

    window.open(
        "https://wa.me/" + WHATSAPP_NUMBER +
        "?text=" + encodeURIComponent(message),
        "_blank"
    );
}

const orderBtn = document.getElementById("orderBtn");

if(orderBtn) {
    orderBtn.addEventListener("click", placeOrder);
}

/* ---------- REVIEW ---------- */

function sendReview(review) {
    const message =
        "નમસ્તે 🙏\n\nમારો અભિપ્રાય:\n\n" +
        review + "\n\nઆભાર.";

    window.open(
        "https://wa.me/" + WHATSAPP_NUMBER +
        "?text=" + encodeURIComponent(message),
        "_blank"
    );
}

/* ---------- VOICE SEARCH ---------- */

if(voiceBtn && ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    const recognition = new SpeechRecognition();

    recognition.lang = "gu-IN";
    recognition.interimResults = false;
    recognition.continuous = false;

    voiceBtn.addEventListener("click", () => {
        try {
            recognition.start();
            voiceBtn.classList.add("listening");

            if(voiceResult) {
                voiceResult.innerText = "🎤 સાંભળી રહ્યું છે...";
            }
        } catch(error) {
            console.warn("Voice recognition:", error);
        }
    });

    recognition.onresult = event => {
        const spokenText = event.results[0][0].transcript.trim();

        if(voiceResult) {
            voiceResult.innerText = "🎤 " + spokenText;
        }

        if(searchInput) {
            searchInput.value = spokenText;
            openCategoryIndex = -1;
            renderMenu(spokenText);

        }
    };

    recognition.onend = () => {
        voiceBtn.classList.remove("listening");
    };

    recognition.onerror = () => {
        voiceBtn.classList.remove("listening");
    };
}

/* ---------- START ---------- */

loadProducts();
