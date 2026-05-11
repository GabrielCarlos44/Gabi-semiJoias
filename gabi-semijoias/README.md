# Gabi Semi Joias — Fullstack

Loja de semijoias com painel administrativo, catálogo público e sistema de autenticação.

---

## 🗂 Estrutura do Projeto

```
gabi-semijoias/
├── src/
│   └── server.ts          ← Backend principal (API + servidor)
├── public/
│   ├── index.html         ← Site público
│   ├── styles.css
│   ├── app.js
│   ├── admin.html         ← Painel admin
│   ├── admin.css
│   └── admin.js
├── data/                  ← Banco SQLite (criado automaticamente)
├── uploads/               ← Imagens enviadas (criado automaticamente)
├── .env                   ← Variáveis de ambiente
├── package.json
└── tsconfig.json
```

---

## ⚡ Como rodar localmente

### Pré-requisitos
- **Node.js 18+** → https://nodejs.org
- **npm** (vem com o Node)

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar ambiente
```bash
cp .env.example .env
# Edite o .env e troque o JWT_SECRET por uma senha segura
```

### 3. Iniciar em desenvolvimento
```bash
npm run dev
```

O servidor sobe em **http://localhost:3000**

### 4. Build para produção
```bash
npm run build
npm start
```

---

## 🔐 Acesso Admin

| Campo | Valor |
|-------|-------|
| URL   | http://localhost:3000/admin |
| Email | admin@gabisemijoias.com |
| Senha | admin123 |

> ⚠️ **Troque a senha do admin após o primeiro acesso em produção.**

---

## 🌐 Rotas da API

### Públicas
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/register` | Cadastrar cliente |
| POST | `/api/auth/login` | Login |
| GET  | `/api/products` | Listar produtos |

### Autenticadas (cliente)
| Método | Rota | Descrição |
|--------|------|-----------|
| GET  | `/api/me` | Dados do usuário logado |
| GET  | `/api/orders/my` | Meus pedidos |
| POST | `/api/orders` | Criar pedido |

### Admin
| Método | Rota | Descrição |
|--------|------|-----------|
| GET    | `/api/admin/products` | Listar produtos |
| POST   | `/api/admin/products` | Criar produto |
| PUT    | `/api/admin/products/:id` | Editar produto |
| DELETE | `/api/admin/products/:id` | Excluir produto |
| POST   | `/api/admin/upload-image` | Upload de 1 imagem |
| POST   | `/api/admin/upload-images` | Upload de múltiplas imagens |
| GET    | `/api/admin/reports/sales` | Relatório de vendas |

---

## ☁️ Deploy em produção (VPS/Railway/Render)

### Variáveis de ambiente obrigatórias
```
PORT=3000
JWT_SECRET=uma_senha_longa_e_aleatoria_aqui
```

### Com PM2 (VPS)
```bash
npm run build
npm install -g pm2
pm2 start dist/server.js --name gabi-joias
pm2 save
pm2 startup
```

### Com Railway / Render
1. Conecte o repositório
2. Defina as variáveis de ambiente no painel
3. Build command: `npm run build`
4. Start command: `npm start`

---

## 🛒 Funcionalidades

- ✅ Catálogo de produtos com galeria de imagens
- ✅ Filtro de lançamentos
- ✅ Sistema de autenticação JWT (cliente + admin)
- ✅ Painel admin com CRUD de produtos
- ✅ Upload de imagens (único e múltiplo)
- ✅ Relatórios de vendas com gráficos (Chart.js)
- ✅ Sistema de pedidos
- ✅ Banco de dados SQLite (zero configuração)
- ✅ Design responsivo (mobile-first)

---

## 📞 Contato da loja

- **WhatsApp:** https://wa.me/5594992363005
- **E-mail:** usegabijoias@gmail.com
