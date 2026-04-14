import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.JWT_SECRET ?? "change_me";
export function signToken(payload) {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}
export function authRequired(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
        res.status(401).json({ error: "Token ausente" });
        return;
    }
    const token = authHeader.replace("Bearer ", "");
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    }
    catch {
        res.status(401).json({ error: "Token invalido" });
    }
}
export function adminRequired(req, res, next) {
    const user = req.user;
    if (!user || user.role !== "admin") {
        res.status(403).json({ error: "Acesso restrito ao administrador" });
        return;
    }
    next();
}
