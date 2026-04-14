const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
const year = document.getElementById("year");
const launchGrid = document.getElementById("launchGrid");

if (year) {
  year.textContent = String(new Date().getFullYear());
}

if (menuToggle && navMenu) {
  menuToggle.addEventListener("click", () => {
    navMenu.classList.toggle("open");
  });
}

document.querySelectorAll("#navMenu a").forEach((item) => {
  item.addEventListener("click", () => {
    navMenu.classList.remove("open");
  });
});

function productCardTemplate(product) {
  const image = product.imageUrl
    ? `<img class="product-photo" src="${product.imageUrl}" alt="${product.name}">`
    : "";
  return `
    <article class="product-card">
      ${image}
      <span class="tag">Lancamento</span>
      <h3>${product.name}</h3>
      <p>${product.category} • Estoque: ${product.stock}</p>
      <strong>${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(product.price)}</strong>
    </article>
  `;
}

async function loadLaunches() {
  if (!launchGrid) return;
  try {
    const response = await fetch("/api/products");
    const products = await response.json();
    const launches = products.filter((item) => item.isLaunch);
    launchGrid.innerHTML = launches.length
      ? launches.map(productCardTemplate).join("")
      : `<article class="product-card"><h3>Sem lancamentos no momento</h3><p>Novo cadastro de lancamento aparecera aqui automaticamente.</p></article>`;
  } catch {
    launchGrid.innerHTML = `<article class="product-card"><h3>Erro ao carregar lancamentos</h3><p>Tente novamente em alguns segundos.</p></article>`;
  }
}

loadLaunches();
