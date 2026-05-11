const menuToggle = document.getElementById("menuToggle");
const navMenu = document.getElementById("navMenu");
const year = document.getElementById("year");
const launchGrid = document.getElementById("launchGrid");
const catalogGrid = document.getElementById("catalogGrid");
const loginFormSite = document.getElementById("loginFormSite");
const registerFormSite = document.getElementById("registerFormSite");
const accountStatus = document.getElementById("accountStatus");
const userIdBadge = document.getElementById("userIdBadge");
const ordersListSite = document.getElementById("ordersListSite");
const logoutBtnSite = document.getElementById("logoutBtnSite");
const adminAccessLink = document.getElementById("adminAccessLink");
const tokenKey = "site_token";
let siteToken = localStorage.getItem(tokenKey) || "";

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
  const images = (product.imageUrls && product.imageUrls.length ? product.imageUrls : [product.imageUrl]).filter(Boolean);
  const cover = images[0];
  const image = cover
    ? `<img class="product-photo" src="${cover}" alt="${product.name}">`
    : "";
  const thumbs = images.slice(0, 4).map((url) => `<img class="product-thumb" src="${url}" alt="${product.name}">`).join("");
  return `
    <article class="product-card">
      ${image}
      <span class="tag">Lançamento</span>
      <h3>${product.name}</h3>
      <p>${product.category} • Estoque: ${product.stock}</p>
      ${thumbs ? `<div class="product-thumbs">${thumbs}</div>` : ""}
      <strong>${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(product.price)}</strong>
    </article>
  `;
}

function catalogCardTemplate(product) {
  const images = (product.imageUrls && product.imageUrls.length ? product.imageUrls : [product.imageUrl]).filter(Boolean);
  const cover = images[0];
  const image = cover
    ? `<img class="product-photo" src="${cover}" alt="${product.name}">`
    : "";
  const thumbs = images.slice(0, 4).map((url) => `<img class="product-thumb" src="${url}" alt="${product.name}">`).join("");
  return `
    <article class="product-card">
      ${image}
      <span class="tag">Coleção</span>
      <h3>${product.name}</h3>
      <p>${product.category}</p>
      ${thumbs ? `<div class="product-thumbs">${thumbs}</div>` : ""}
      <strong>${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(product.price)}</strong>
    </article>
  `;
}

function renderOrders(orders) {
  if (!ordersListSite) return;
  if (!orders.length) {
    ordersListSite.innerHTML = `<div class="order-item">Nenhuma compra encontrada.</div>`;
    return;
  }
  ordersListSite.innerHTML = orders.map((order) => `
    <div class="order-item">
      <strong>${order.id}</strong><br>
      Data: ${new Date(order.createdAt).toLocaleString("pt-BR")}<br>
      Pagamento: ${order.paymentMethod}<br>
      Total: ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(order.total)}
    </div>
  `).join("");
}

async function authedFetch(path, options = {}) {
  const headers = { ...(options.headers || {}), "Content-Type": "application/json" };
  if (siteToken) headers.Authorization = `Bearer ${siteToken}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Erro na autenticação");
  return data;
}

async function refreshAccount() {
  if (!accountStatus || !userIdBadge || !ordersListSite) return;
  if (!siteToken) {
    accountStatus.textContent = "Você ainda não está logado.";
    userIdBadge.textContent = "-";
    if (adminAccessLink) adminAccessLink.classList.add("hidden");
    renderOrders([]);
    return;
  }

  try {
    const me = await authedFetch("/api/me");
    accountStatus.textContent = `Logado como ${me.user.email} (${me.user.role})`;
    userIdBadge.textContent = String(me.user.userId);
    if (adminAccessLink) {
      if (me.user.role === "admin") adminAccessLink.classList.remove("hidden");
      else adminAccessLink.classList.add("hidden");
    }

    const myOrders = await authedFetch("/api/orders/my");
    renderOrders(myOrders.orders);
  } catch (error) {
    siteToken = "";
    localStorage.removeItem(tokenKey);
    accountStatus.textContent = error.message;
    userIdBadge.textContent = "-";
    if (adminAccessLink) adminAccessLink.classList.add("hidden");
    renderOrders([]);
  }
}

async function loadLaunches() {
  if (!launchGrid && !catalogGrid) return;
  try {
    const response = await fetch("/api/products");
    const products = await response.json();
    const launches = products.filter((item) => item.isLaunch);
    if (launchGrid) {
      launchGrid.innerHTML = launches.length
        ? launches.map(productCardTemplate).join("")
        : `<article class="product-card"><h3>Sem lançamentos no momento</h3><p>Novo cadastro de lançamento aparecerá aqui automaticamente.</p></article>`;
    }

    if (catalogGrid) {
      catalogGrid.innerHTML = products.length
        ? products.map(catalogCardTemplate).join("")
        : `<article class="product-card"><h3>Catálogo vazio</h3><p>Cadastre produtos no painel admin para exibir aqui.</p></article>`;
    }
  } catch {
    if (launchGrid) {
      launchGrid.innerHTML = `<article class="product-card"><h3>Erro ao carregar lançamentos</h3><p>Tente novamente em alguns segundos.</p></article>`;
    }
    if (catalogGrid) {
      catalogGrid.innerHTML = `<article class="product-card"><h3>Erro ao carregar catálogo</h3><p>Tente novamente em alguns segundos.</p></article>`;
    }
  }
}

if (loginFormSite) {
  loginFormSite.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(loginFormSite);
    try {
      const data = await authedFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: String(form.get("email")),
          password: String(form.get("password"))
        })
      });
      siteToken = data.token;
      localStorage.setItem(tokenKey, siteToken);
      if (data.user?.role === "admin") {
        window.location.href = "/admin";
        return;
      }
      await refreshAccount();
    } catch (error) {
      if (accountStatus) accountStatus.textContent = error.message;
    }
  });
}

if (registerFormSite) {
  registerFormSite.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(registerFormSite);
    try {
      const data = await authedFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: String(form.get("name")),
          email: String(form.get("email")),
          password: String(form.get("password"))
        })
      });
      siteToken = data.token;
      localStorage.setItem(tokenKey, siteToken);
      await refreshAccount();
    } catch (error) {
      if (accountStatus) accountStatus.textContent = error.message;
    }
  });
}

if (logoutBtnSite) {
  logoutBtnSite.addEventListener("click", async () => {
    siteToken = "";
    localStorage.removeItem(tokenKey);
    await refreshAccount();
  });
}

loadLaunches();
refreshAccount();
