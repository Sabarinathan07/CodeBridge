import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import connectDB from "./config/db.js";
import authRoutes from "./routes/api/auth.js";
import userRoutes from "./routes/api/users.js";
import postRoutes from "./routes/api/posts.js";
import profileRoutes from "./routes/api/profile.js";

const DEFAULT_ORIGINS = "http://localhost:3000,https://codebridge.sabari.dev";

const app = express();

// One proxy (Vercel) sits in front, so rate limits apply to the visitor's IP.
app.set("trust proxy", 1);

app.use(helmet());
app.use(
    cors({
        origin: (process.env.CLIENT_ORIGIN || DEFAULT_ORIGINS)
            .split(",")
            .map((origin) => origin.trim()),
        methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
        optionsSuccessStatus: 204,
    })
);
app.use(express.json({ limit: "10kb" }));

app.get("/", (req, res) => res.json({ name: "CodeBridge API", status: "ok" }));

app.use(
    "/api",
    rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: {
            errors: [{ msg: "Too many requests, please try again later" }],
        },
    })
);

// Wait for the database before any route runs.
app.use("/api", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        console.error("Database connection failed:", err.name);
        res.status(503).json({
            errors: [{ msg: "The database is unavailable, please try again" }],
        });
    }
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/profile", profileRoutes);

// Express would log the whole error, which includes the body of a malformed
// request and so possibly a password. Log only what kind of error it was.
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    console.error("Request failed:", status, err.type || err.name);
    res.status(status).json({
        errors: [{ msg: status === 500 ? "Server error" : "Invalid request" }],
    });
});

export default app;
