export type Product = {
  id: number;
  name: string;
  category: "Aneis" | "Colares" | "Brincos" | "Pulseiras";
  price: number;
  stock: number;
  imageUrl: string;
  isLaunch: boolean;
};

export type User = {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: "admin" | "customer";
};

export type OrderItem = {
  productId: number;
  name: string;
  category: Product["category"];
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type Order = {
  id: string;
  userId: number;
  userEmail: string;
  paymentMethod: "pix" | "card" | "cash";
  total: number;
  createdAt: string;
  items: OrderItem[];
};

export const products: Product[] = [
  {
    id: 1,
    name: "Anel Solitario Rose",
    category: "Aneis",
    price: 159,
    stock: 15,
    imageUrl: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=800&q=80",
    isLaunch: true
  },
  {
    id: 2,
    name: "Colar Coracao Duplo",
    category: "Colares",
    price: 129,
    stock: 20,
    imageUrl: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80",
    isLaunch: true
  },
  {
    id: 3,
    name: "Brinco Argola Italiana",
    category: "Brincos",
    price: 89,
    stock: 25,
    imageUrl: "https://images.unsplash.com/photo-1635767798638-3665c4f9c9bd?auto=format&fit=crop&w=800&q=80",
    isLaunch: false
  },
  {
    id: 4,
    name: "Pulseira Riviera",
    category: "Pulseiras",
    price: 199,
    stock: 10,
    imageUrl: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80",
    isLaunch: false
  }
];

export const users: User[] = [
  {
    id: 1,
    name: "Administrador",
    email: "admin@gabisemijoias.com",
    passwordHash: "$2a$10$1lRdaTBLKosRA3d9r8nBSOmM7xS64Fciz54fXVsy9crsPiwhfrlHi",
    role: "admin"
  }
];

export const orders: Order[] = [];
