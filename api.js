
function renderMenu(search = "") {

    if (!menuContainer) return;

    menuContainer.innerHTML = "";

    const keyword = search.toLowerCase().trim();

    let totalProducts = 0;

    // TWO COLUMN CATEGORY GRID
    menuContainer.style.setProperty("display", "grid", "important");
    menuContainer.style.setProperty(
        "grid-template-columns",
        "repeat(2, minmax(0, 1fr))",
        "important"
    );
    menuContainer.style.setProperty("gap", "12px", "important");
    menuContainer.style.setProperty("align-items", "start", "important");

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

    // CATEGORY + ITS OWN PRODUCTS
    visibleCategories.forEach(item => {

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

        menuContainer.appendChild(tile);

        // OPEN PRODUCTS IMMEDIATELY AFTER THIS CATEGORY
        if (
            keyword !== "" ||
            openCategories[item.index] === true
        ) {

            const section = document.createElement("section");

            section.className = "category-products";

            section.style.setProperty(
                "grid-column",
                "1 / -1",
                "important"
            );

            section.style.setProperty("display", "block", "important");
            section.style.setProperty("width", "100%", "important");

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
            <div class="no-products"
                 style="grid-column:1 / -1">
                🔍<br><br>No Products Found
            </div>
        `;
    }
}
