const loginCard = document.getElementById("loginCard");
const adminArea = document.getElementById("adminArea");
const loginForm = document.getElementById("loginForm");
const loginMsg = document.getElementById("loginMsg");
const productForm = document.getElementById("productForm");
const productMsg = document.getElementById("productMsg");
const productsTableBody = document.getElementById("productsTableBody");
const clearFormBtn = document.getElementById("clearFormBtn");
const logoutBtn = document.getElementById("logoutBtn");
const uploadBtn = document.getElementById("uploadBtn");

const kpiSales = document.getElementById("kpiSales");
const kpiOrders = document.getElementById("kpiOrders");
const kpiTicket = document.getElementById("kpiTicket");

const tokenKey = "admin_token";
const siteTokenKey = "site_token";
let token = localStorage.getItem(tokenKey) || localStorage.getItem(siteTokenKey) || "";
let charts = [];
let productsCache = [];

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(path, { ...options, headers });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : JSON.stringify(data.error));
  return data;
}

async function uploadImageFile(file) {
  const form = new FormData();
  form.append("image", file);
  const response = await fetch("/api/admin/upload-image", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Erro no upload");
  return data.imageUrl;
}

async function uploadImageFiles(files) {
  const form = new FormData();
  files.forEach((file) => form.append("images", file));
  const response = await fetch("/api/admin/upload-images", {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form
  });
  const data = await response.json();
  if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Erro no upload");
  return data.imageUrls;
}

async function ensureAdmin() {
  if (!token) return false;
  try {
    const { user } = await api("/api/me");
    return user.role === "admin";
  } catch {
    return false;
  }
}

function showLogin(message) {
  loginCard.classList.remove("hidden");
  adminArea.classList.add("hidden");
  if (message) loginMsg.textContent = message;
}

function showAdmin() {
  loginCard.classList.add("hidden");
  adminArea.classList.remove("hidden");
}

function clearProductForm() {
  productForm.reset();
  productForm.elements.id.value = "";
}

async function loadProducts() {
  productsCache = await api("/api/admin/products");
  productsTableBody.innerHTML = productsCache.map((item) => `
    <tr>
      <td>${item.id}</td>
      <td>${item.name}</td>
      <td>${item.category}</td>
      <td>${formatCurrency(item.price)}</td>
      <td>${item.stock}</td>
      <td>${item.imageUrl ? `<img class="thumb" src="${item.imageUrl}" alt="${item.name}">` : "-"}</td>
      <td>${item.isLaunch ? "Sim" : "Não"}</td>
      <td>
        <button class="btn btn-outline" data-edit-id="${item.id}">Editar</button>
        <button class="btn btn-primary" data-delete="${item.id}">Excluir</button>
      </td>
    </tr>
  `).join("");

  productsTableBody.querySelectorAll("[data-edit-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const itemId = Number(button.dataset.editId);
      const item = productsCache.find((p) => p.id === itemId);
      if (!item) return;
      productForm.elements.id.value = item.id;
      productForm.elements.name.value = item.name;
      productForm.elements.category.value = item.category;
      productForm.elements.price.value = item.price;
      productForm.elements.stock.value = item.stock;
      productForm.elements.imageUrl.value = item.imageUrl || "";
      productForm.elements.imageUrlsText.value = (item.imageUrls || []).join("\n");
      productForm.elements.isLaunch.checked = Boolean(item.isLaunch);
      productMsg.textContent = `Editando produto #${item.id}`;
    });
  });

  productsTableBody.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.dataset.delete);
      if (!confirm(`Excluir produto #${id}?`)) return;
      try {
        await api(`/api/admin/products/${id}`, { method: "DELETE" });
        productMsg.textContent = "Produto excluído com sucesso.";
        await Promise.all([loadProducts(), loadReports()]);
      } catch (error) {
        productMsg.textContent = error.message;
      }
    });
  });
}

function destroyCharts() {
  charts.forEach((chart) => chart.destroy());
  charts = [];
}

function renderReports(report) {
  kpiSales.textContent = formatCurrency(report.totals.totalSales);
  kpiOrders.textContent = String(report.totals.totalOrders);
  kpiTicket.textContent = formatCurrency(report.totals.averageTicket);

  destroyCharts();

  const dayCtx = document.getElementById("salesByDayChart");
  const categoryCtx = document.getElementById("salesByCategoryChart");
  const paymentCtx = document.getElementById("salesByPaymentChart");

  charts.push(new Chart(dayCtx, {
    type: "line",
    data: {
      labels: report.salesByDay.map((i) => i.date),
      datasets: [{ label: "Vendas", data: report.salesByDay.map((i) => i.value), borderColor: "#7f2231", backgroundColor: "rgba(127,34,49,.2)" }]
    }
  }));

  charts.push(new Chart(categoryCtx, {
    type: "bar",
    data: {
      labels: report.salesByCategory.map((i) => i.category),
      datasets: [{ label: "Categoria", data: report.salesByCategory.map((i) => i.value), backgroundColor: ["#7f2231", "#a55a33", "#7f5f22", "#5d3f2f"] }]
    }
  }));

  charts.push(new Chart(paymentCtx, {
    type: "pie",
    data: {
      labels: report.salesByPayment.map((i) => i.paymentMethod),
      datasets: [{ data: report.salesByPayment.map((i) => i.value), backgroundColor: ["#7f2231", "#c0935a"] }]
    }
  }));
}

async function loadReports() {
  const report = await api("/api/admin/reports/sales");
  renderReports(report);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(loginForm);
  try {
    const result = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: String(formData.get("email")),
        password: String(formData.get("password"))
      })
    });
    if (result.user.role !== "admin") throw new Error("Acesso permitido apenas para admin.");
    token = result.token;
    localStorage.setItem(tokenKey, token);
    localStorage.setItem(siteTokenKey, token);
    loginMsg.textContent = "";
    showAdmin();
    await Promise.all([loadProducts(), loadReports()]);
  } catch (error) {
    loginMsg.textContent = error.message;
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(productForm);
  const id = String(formData.get("id"));
  const payload = {
    name: String(formData.get("name")),
    category: String(formData.get("category")),
    price: Number(formData.get("price")),
    stock: Number(formData.get("stock")),
    imageUrl: String(formData.get("imageUrl") || ""),
    imageUrls: String(formData.get("imageUrlsText") || "")
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean),
    isLaunch: formData.get("isLaunch") === "on"
  };

  try {
    const selectedFile = productForm.elements.imageFile.files?.[0];
    if (selectedFile) {
      payload.imageUrl = await uploadImageFile(selectedFile);
      payload.imageUrls = [payload.imageUrl, ...payload.imageUrls.filter((url) => url !== payload.imageUrl)];
    }

    const multipleFiles = Array.from(productForm.elements.imageFiles.files || []);
    if (multipleFiles.length > 0) {
      const uploadedUrls = await uploadImageFiles(multipleFiles);
      payload.imageUrls = [...uploadedUrls, ...payload.imageUrls.filter((url) => !uploadedUrls.includes(url))];
    }

    if (!payload.imageUrl && payload.imageUrls.length > 0) {
      payload.imageUrl = payload.imageUrls[0];
    }

    if (id) {
      await api(`/api/admin/products/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      productMsg.textContent = "Produto atualizado com sucesso.";
    } else {
      await api("/api/admin/products", { method: "POST", body: JSON.stringify(payload) });
      productMsg.textContent = "Produto criado com sucesso.";
    }
    clearProductForm();
    await Promise.all([loadProducts(), loadReports()]);
  } catch (error) {
    productMsg.textContent = error.message;
  }
});

clearFormBtn.addEventListener("click", clearProductForm);

uploadBtn.addEventListener("click", async () => {
  const selectedFile = productForm.elements.imageFile.files?.[0];
  const multipleFiles = Array.from(productForm.elements.imageFiles.files || []);
  if (!selectedFile && multipleFiles.length === 0) {
    productMsg.textContent = "Selecione ao menos uma imagem para enviar.";
    return;
  }

  try {
    let allUploaded = [];
    if (selectedFile) {
      const imageUrl = await uploadImageFile(selectedFile);
      productForm.elements.imageUrl.value = imageUrl;
      allUploaded.push(imageUrl);
    }
    if (multipleFiles.length > 0) {
      const uploadedUrls = await uploadImageFiles(multipleFiles);
      allUploaded = [...allUploaded, ...uploadedUrls];
    }

    const currentGallery = (productForm.elements.imageUrlsText.value || "")
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean);
    const merged = [...allUploaded, ...currentGallery.filter((url) => !allUploaded.includes(url))];
    productForm.elements.imageUrlsText.value = merged.join("\n");

    if (!productForm.elements.imageUrl.value && merged.length) {
      productForm.elements.imageUrl.value = merged[0];
    }
    productMsg.textContent = "Imagem(ns) enviada(s) com sucesso.";
  } catch (error) {
    productMsg.textContent = error.message;
  }
});

logoutBtn.addEventListener("click", () => {
  token = "";
  localStorage.removeItem(tokenKey);
  localStorage.removeItem(siteTokenKey);
  showLogin("Sessão encerrada.");
  destroyCharts();
});

(async () => {
  const isAdmin = await ensureAdmin();
  if (!isAdmin) {
    showLogin("Entre com uma conta admin para acessar o painel.");
    return;
  }
  showAdmin();
  await Promise.all([loadProducts(), loadReports()]);
})();
