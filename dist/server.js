import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { adminRequired, authRequired, signToken } from "./auth.js";
import { orders, products, users } from "./data.js";
import { checkoutSchema, loginSchema, productCreateSchema, productUpdateSchema, registerSchema } from "./validation.js";
const app = express();
const port = Number(process.env.PORT ?? 3000);
const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname) || ".jpg";
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
    }
});
const upload = multer({
    storage,
    fileFilter: (_req, file, cb) => {
        if (!file.mimetype.startsWith("image/")) {
            cb(new Error("Apenas imagens sao permitidas"));
            return;
        }
        cb(null, true);
    },
    limits: { fileSize: 5 * 1024 * 1024 }
});
app.use(cors());
app.use(express.json());
app.use(express.static("."));
app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
});
app.post("/api/auth/register", async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const { name, email, password } = parsed.data;
    const exists = users.some((user) => user.email === email);
    if (exists) {
        res.status(409).json({ error: "Email ja cadastrado" });
        return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = {
        id: users.length + 1,
        name,
        email,
        passwordHash,
        role: "customer"
    };
    users.push(user);
    const token = signToken({ userId: user.id, email: user.email, role: user.role });
    res.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
app.post("/api/auth/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const { email, password } = parsed.data;
    const user = users.find((item) => item.email === email);
    if (!user) {
        res.status(401).json({ error: "Credenciais invalidas" });
        return;
    }
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
        res.status(401).json({ error: "Credenciais invalidas" });
        return;
    }
    const token = signToken({ userId: user.id, email: user.email, role: user.role });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
app.get("/api/products", (_req, res) => {
    res.json(products);
});
app.get("/api/products/:id", (req, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "ID invalido" });
        return;
    }
    const product = products.find((item) => item.id === id);
    if (!product) {
        res.status(404).json({ error: "Produto nao encontrado" });
        return;
    }
    res.json(product);
});
app.get("/api/admin/products", authRequired, adminRequired, (_req, res) => {
    res.json(products);
});
app.post("/api/admin/products", authRequired, adminRequired, (req, res) => {
    const parsed = productCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const nextId = products.length === 0 ? 1 : Math.max(...products.map((item) => item.id)) + 1;
    const newProduct = { id: nextId, ...parsed.data };
    products.push(newProduct);
    res.status(201).json(newProduct);
});
app.put("/api/admin/products/:id", authRequired, adminRequired, (req, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "ID invalido" });
        return;
    }
    const parsed = productUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const product = products.find((item) => item.id === id);
    if (!product) {
        res.status(404).json({ error: "Produto nao encontrado" });
        return;
    }
    Object.assign(product, parsed.data);
    res.json(product);
});
app.delete("/api/admin/products/:id", authRequired, adminRequired, (req, res) => {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
        res.status(400).json({ error: "ID invalido" });
        return;
    }
    const index = products.findIndex((item) => item.id === id);
    if (index === -1) {
        res.status(404).json({ error: "Produto nao encontrado" });
        return;
    }
    const [deleted] = products.splice(index, 1);
    res.json({ deleted });
});
app.post("/api/admin/upload-image", authRequired, adminRequired, upload.single("image"), (req, res) => {
    if (!req.file) {
        res.status(400).json({ error: "Nenhuma imagem enviada" });
        return;
    }
    res.status(201).json({ imageUrl: `/uploads/${req.file.filename}` });
});
app.get("/api/admin/reports/sales", authRequired, adminRequired, (_req, res) => {
    const totalSales = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;
    const averageTicket = totalOrders === 0 ? 0 : totalSales / totalOrders;
    const salesByDayMap = new Map();
    const salesByCategoryMap = new Map();
    const salesByPaymentMap = new Map();
    for (const order of orders) {
        const day = order.createdAt.slice(0, 10);
        salesByDayMap.set(day, (salesByDayMap.get(day) ?? 0) + order.total);
        salesByPaymentMap.set(order.paymentMethod, (salesByPaymentMap.get(order.paymentMethod) ?? 0) + order.total);
        for (const item of order.items) {
            salesByCategoryMap.set(item.category, (salesByCategoryMap.get(item.category) ?? 0) + item.subtotal);
        }
    }
    const salesByDay = Array.from(salesByDayMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, value]) => ({ date, value }));
    const salesByCategory = Array.from(salesByCategoryMap.entries()).map(([category, value]) => ({ category, value }));
    const salesByPayment = Array.from(salesByPaymentMap.entries()).map(([paymentMethod, value]) => ({ paymentMethod, value }));
    res.json({
        totals: { totalSales, totalOrders, averageTicket },
        salesByDay,
        salesByCategory,
        salesByPayment
    });
});
app.post("/api/checkout", authRequired, async (req, res) => {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten() });
        return;
    }
    const user = req.user;
    const { items, phone, paymentMethod } = parsed.data;
    const lines = items.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) {
            throw new Error(`Produto ${item.productId} nao encontrado`);
        }
        if (product.stock < item.quantity) {
            throw new Error(`Sem estoque para ${product.name}`);
        }
        return { product, quantity: item.quantity, subtotal: item.quantity * product.price };
    });
    const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
    const orderId = `ORD-${Date.now()}`;
    const payment = {
        provider: "mock-payment",
        paymentMethod,
        status: "pending",
        checkoutUrl: `${process.env.PAYMENT_API_URL ?? "https://example-payments.test"}/checkout/${orderId}`,
        amount: total
    };
    const whatsappMessage = `Pedido ${orderId} criado para ${user.email}. Total R$ ${total}. Pagamento ${paymentMethod}.`;
    const whatsapp = {
        provider: "mock-whatsapp",
        status: "queued",
        endpoint: process.env.WHATSAPP_API_URL ?? "https://example-whatsapp.test/messages",
        phone,
        preview: whatsappMessage
    };
    orders.push({
        id: orderId,
        userId: user.userId,
        userEmail: user.email,
        paymentMethod,
        total,
        createdAt: new Date().toISOString(),
        items: lines.map((line) => ({
            productId: line.product.id,
            name: line.product.name,
            category: line.product.category,
            quantity: line.quantity,
            unitPrice: line.product.price,
            subtotal: line.subtotal
        }))
    });
    res.status(201).json({
        orderId,
        total,
        items: lines.map((line) => ({
            productId: line.product.id,
            name: line.product.name,
            quantity: line.quantity,
            subtotal: line.subtotal
        })),
        payment,
        whatsapp
    });
});
app.get("/api/me", authRequired, (req, res) => {
    const user = req.user;
    res.json({ user });
});
app.get("/admin", (_req, res) => {
    res.sendFile("admin.html", { root: process.cwd() });
});
app.get("*", (_req, res) => {
    res.sendFile("index.html", { root: process.cwd() });
});
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});
