import { z } from "zod";
export const registerSchema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6)
});
export const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6)
});
export const checkoutSchema = z.object({
    items: z.array(z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().positive()
    })).min(1),
    phone: z.string().min(10),
    paymentMethod: z.enum(["pix", "card", "cash"])
});
export const productCreateSchema = z.object({
    name: z.string().min(3),
    category: z.enum(["Aneis", "Colares", "Brincos", "Pulseiras"]),
    price: z.number().positive(),
    stock: z.number().int().min(0),
    imageUrl: z.union([z.string().url(), z.string().startsWith("/uploads/"), z.literal("")]).default(""),
    isLaunch: z.boolean().default(false)
});
export const productUpdateSchema = productCreateSchema.partial();
