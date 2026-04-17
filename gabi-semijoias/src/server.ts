import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Database from "better-sqlite3";
import multer from "multer";
import { z } from "zod";

// ─── Paths ────────────────────────────────────────────────────────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

// ─── Env ──────────────────────────────────────────────────────────────────────
const PORT = Number(process.env.PORT ?? 3000);
const JWT_SECRET = process.env.JWT_SECRET ?? "gabi_semijoias_secret";
const DB_PATH = process.env.DATABASE_PATH ?? path.join(ROOT, "data", "gabisemijoias.db");

// ─── Database ─────────────────────────────────────────────────────────────────
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT    NOT NULL,
    email     TEXT    NOT NULL UNIQUE,
    password  TEXT    NOT NULL,
    role      TEXT    NOT NULL DEFAULT 'customer',
    createdAt TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT    NOT NULL,
    category  TEXT    NOT NULL,
    price     REAL    NOT NULL,
    stock     INTEGER NOT NULL DEFAULT 0,
    imageUrl  TEXT    DEFAULT '',
    imageUrls TEXT    DEFAULT '[]',
    isLaunch  INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    userId        INTEGER NOT NULL,
    total         REAL    NOT NULL,
    paymentMethod TEXT    NOT NULL DEFAULT 'Pix',
    status        TEXT    NOT NULL DEFAULT 'pending',
    createdAt     TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (userId) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    orderId   INTEGER NOT NULL,
    productId INTEGER NOT NULL,
    quantity  INTEGER NOT NULL,
    price     REAL    NOT NULL,
    FOREIGN KEY (orderId)   REFERENCES orders(id),
    FOREIGN KEY (productId) REFERENCES products(id)
  );
`);

// Seed admin user se não existir
const adminExists = db.prepare("SELECT id FROM users WHERE email = ?").get("admin@gabisemijoias.com");
if (!adminExists) {
  const hashed = bcrypt.hashSync("admin123", 10);
  db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)").run(
    "Administrador",
    "admin@gabisemijoias.com",
    hashed,
    "admin"
  );
  console.log("✅ Admin criado: admin@gabisemijoias.com / admin123");
}

// ─── Multer (upload de imagens) ───────────────────────────────────────────────
const uploadsDir = path.join(ROOT, "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

// ─── JWT helpers ──────────────────────────────────────────────────────────────
interface JwtPayload {
  userId: number;
  role: string;
}

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}

function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

// ─── Middleware de autenticação ───────────────────────────────────────────────
function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Token não fornecido." });
    return;
  }
  try {
    const payload = verifyToken(header.slice(7));
    (req as any).user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Token inválido ou expirado." });
  }
}

function adminMiddleware(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req, res, () => {
    if ((req as any).user?.role !== "admin") {
      res.status(403).json({ error: "Acesso restrito a administradores." });
      return;
    }
    next();
  });
}

// ─── Helper: serializar produto ───────────────────────────────────────────────
function serializeProduct(row: any) {
  let imageUrls: string[] = [];
  try { imageUrls = JSON.parse(row.imageUrls ?? "[]"); } catch { imageUrls = []; }
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    stock: row.stock,
    imageUrl: row.imageUrl ?? "",
    imageUrls,
    isLaunch: Boolean(row.isLaunch),
    createdAt: row.createdAt,
  };
}

// ─── App ──────────────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json());

// Servir arquivos estáticos
app.use(express.static(path.join(ROOT, "public")));
app.use("/uploads", express.static(uploadsDir));

// ─── Auth routes ──────────────────────────────────────────────────────────────
const RegisterSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
});

app.post("/api/auth/register", async (req: Request, res: Response): Promise<void> => {
  const parse = RegisterSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.flatten() }); return; }
  const { name, email, password } = parse.data;

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) { res.status(409).json({ error: "E-mail já cadastrado." }); return; }

  const hashed = await bcrypt.hash(password, 10);
  const result = db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'customer')").run(name, email, hashed);
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(result.lastInsertRowid) as any;
  const token = signToken({ userId: user.id, role: user.role });
  res.status(201).json({ token, user: { userId: user.id, name: user.name, email: user.email, role: user.role } });
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post("/api/auth/login", async (req: Request, res: Response): Promise<void> => {
  const parse = LoginSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.flatten() }); return; }
  const { email, password } = parse.data;

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
  if (!user) { res.status(401).json({ error: "E-mail ou senha incorretos." }); return; }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) { res.status(401).json({ error: "E-mail ou senha incorretos." }); return; }

  const token = signToken({ userId: user.id, role: user.role });
  res.json({ token, user: { userId: user.id, name: user.name, email: user.email, role: user.role } });
});

// ─── /api/me ──────────────────────────────────────────────────────────────────
app.get("/api/me", authMiddleware, (req: Request, res: Response): void => {
  const { userId, role } = (req as any).user as JwtPayload;
  const user = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(userId) as any;
  if (!user) { res.status(404).json({ error: "Usuário não encontrado." }); return; }
  res.json({ user: { userId: user.id, name: user.name, email: user.email, role } });
});

// ─── Produtos públicos ────────────────────────────────────────────────────────
app.get("/api/products", (_req: Request, res: Response): void => {
  const rows = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
  res.json(rows.map(serializeProduct));
});

// ─── Admin: produtos ──────────────────────────────────────────────────────────
const ProductSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  price: z.number().positive(),
  stock: z.number().int().min(0),
  imageUrl: z.string().optional().default(""),
  imageUrls: z.array(z.string()).optional().default([]),
  isLaunch: z.boolean().optional().default(false),
});

app.get("/api/admin/products", adminMiddleware, (_req: Request, res: Response): void => {
  const rows = db.prepare("SELECT * FROM products ORDER BY id DESC").all();
  res.json(rows.map(serializeProduct));
});

app.post("/api/admin/products", adminMiddleware, (req: Request, res: Response): void => {
  const parse = ProductSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.flatten() }); return; }
  const d = parse.data;
  const result = db.prepare(
    "INSERT INTO products (name, category, price, stock, imageUrl, imageUrls, isLaunch) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(d.name, d.category, d.price, d.stock, d.imageUrl, JSON.stringify(d.imageUrls), d.isLaunch ? 1 : 0);
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(serializeProduct(row));
});

app.put("/api/admin/products/:id", adminMiddleware, (req: Request, res: Response): void => {
  const id = Number(req.params.id);
  const parse = ProductSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.flatten() }); return; }
  const d = parse.data;
  const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existing) { res.status(404).json({ error: "Produto não encontrado." }); return; }
  db.prepare(
    "UPDATE products SET name=?, category=?, price=?, stock=?, imageUrl=?, imageUrls=?, isLaunch=? WHERE id=?"
  ).run(d.name, d.category, d.price, d.stock, d.imageUrl, JSON.stringify(d.imageUrls), d.isLaunch ? 1 : 0, id);
  const row = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  res.json(serializeProduct(row));
});

app.delete("/api/admin/products/:id", adminMiddleware, (req: Request, res: Response): void => {
  const id = Number(req.params.id);
  const existing = db.prepare("SELECT id FROM products WHERE id = ?").get(id);
  if (!existing) { res.status(404).json({ error: "Produto não encontrado." }); return; }
  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  res.json({ success: true });
});

// ─── Admin: upload de imagens ─────────────────────────────────────────────────
app.post("/api/admin/upload-image", adminMiddleware, upload.single("image"), (req: Request, res: Response): void => {
  if (!req.file) { res.status(400).json({ error: "Nenhuma imagem enviada." }); return; }
  res.json({ imageUrl: `/uploads/${req.file.filename}` });
});

app.post("/api/admin/upload-images", adminMiddleware, upload.array("images", 20), (req: Request, res: Response): void => {
  const files = req.files as Express.Multer.File[];
  if (!files?.length) { res.status(400).json({ error: "Nenhuma imagem enviada." }); return; }
  res.json({ imageUrls: files.map((f) => `/uploads/${f.filename}`) });
});

// ─── Admin: relatórios de vendas ──────────────────────────────────────────────
app.get("/api/admin/reports/sales", adminMiddleware, (_req: Request, res: Response): void => {
  const totalSalesRow = db.prepare("SELECT COALESCE(SUM(total), 0) as total FROM orders").get() as any;
  const totalOrdersRow = db.prepare("SELECT COUNT(*) as count FROM orders").get() as any;
  const totalSales = totalSalesRow.total as number;
  const totalOrders = totalOrdersRow.count as number;
  const averageTicket = totalOrders > 0 ? totalSales / totalOrders : 0;

  const salesByDay = db.prepare(`
    SELECT DATE(createdAt) as date, SUM(total) as value
    FROM orders
    GROUP BY DATE(createdAt)
    ORDER BY date ASC
    LIMIT 30
  `).all() as any[];

  const salesByCategory = db.prepare(`
    SELECT p.category, SUM(oi.price * oi.quantity) as value
    FROM order_items oi
    JOIN products p ON p.id = oi.productId
    GROUP BY p.category
    ORDER BY value DESC
  `).all() as any[];

  const salesByPayment = db.prepare(`
    SELECT paymentMethod, SUM(total) as value
    FROM orders
    GROUP BY paymentMethod
    ORDER BY value DESC
  `).all() as any[];

  // Se não houver dados, retornar arrays de exemplo para os gráficos não ficarem vazios
  const today = new Date().toISOString().split("T")[0];
  res.json({
    totals: { totalSales, totalOrders, averageTicket },
    salesByDay: salesByDay.length ? salesByDay : [{ date: today, value: 0 }],
    salesByCategory: salesByCategory.length ? salesByCategory : [{ category: "Sem dados", value: 0 }],
    salesByPayment: salesByPayment.length ? salesByPayment : [{ paymentMethod: "Sem dados", value: 0 }],
  });
});

// ─── Pedidos do cliente ────────────────────────────────────────────────────────
app.get("/api/orders/my", authMiddleware, (req: Request, res: Response): void => {
  const { userId } = (req as any).user as JwtPayload;
  const orders = db.prepare(
    "SELECT * FROM orders WHERE userId = ? ORDER BY createdAt DESC"
  ).all(userId) as any[];
  res.json({ orders });
});

const OrderSchema = z.object({
  items: z.array(z.object({ productId: z.number(), quantity: z.number().int().min(1) })).min(1),
  paymentMethod: z.enum(["Pix", "Cartão", "Dinheiro"]).default("Pix"),
});

app.post("/api/orders", authMiddleware, (req: Request, res: Response): void => {
  const { userId } = (req as any).user as JwtPayload;
  const parse = OrderSchema.safeParse(req.body);
  if (!parse.success) { res.status(400).json({ error: parse.error.flatten() }); return; }
  const { items, paymentMethod } = parse.data;

  let total = 0;
  const resolved: { productId: number; quantity: number; price: number }[] = [];
  for (const item of items) {
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(item.productId) as any;
    if (!product) { res.status(400).json({ error: `Produto ${item.productId} não encontrado.` }); return; }
    if (product.stock < item.quantity) { res.status(400).json({ error: `Estoque insuficiente para ${product.name}.` }); return; }
    resolved.push({ productId: item.productId, quantity: item.quantity, price: product.price });
    total += product.price * item.quantity;
  }

  const createOrder = db.transaction(() => {
    const orderResult = db.prepare(
      "INSERT INTO orders (userId, total, paymentMethod, status) VALUES (?, ?, ?, 'confirmed')"
    ).run(userId, total, paymentMethod);
    const orderId = orderResult.lastInsertRowid;
    for (const item of resolved) {
      db.prepare("INSERT INTO order_items (orderId, productId, quantity, price) VALUES (?, ?, ?, ?)").run(
        orderId, item.productId, item.quantity, item.price
      );
      db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?").run(item.quantity, item.productId);
    }
    return orderId;
  });

  const orderId = createOrder();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  res.status(201).json({ order });
});

// ─── Rotas SPA (admin) ────────────────────────────────────────────────────────
app.get("/admin", (_req: Request, res: Response): void => {
  res.sendFile(path.join(ROOT, "public", "admin.html"));
});

// Fallback → index
app.get("*", (_req: Request, res: Response): void => {
  res.sendFile(path.join(ROOT, "public", "index.html"));
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`📦 Banco de dados: ${DB_PATH}`);
  console.log(`🖼  Uploads: ${uploadsDir}`);
  console.log(`👤 Admin: admin@gabisemijoias.com / admin123`);
});
