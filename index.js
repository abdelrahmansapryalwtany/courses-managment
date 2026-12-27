import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "path";
import swaggerSpec from "./config/swagger.js";

import coursesRouter from "./routes/courses.route.js";
import usersRouter from "./routes/users.route.js";
import productsRouter from "./routes/products.route.js";
import ordersRouter from "./routes/orders.route.js";
import { handleShippingWebhook } from "./controllers/webhook.controllers.js";
import {
  startOrderCleanupJob,
  runOrderCleanup,
} from "./jobs/orderCleanupJob.js";
import { verifyToken } from "./middlewares/verifyToken.js";
import allowedTo from "./middlewares/allowedTo.js";
import userRoles from "./utils/userRoles.js";
import CronLog from "./models/cronLog.model.js";
import WebhookEvent from "./models/webhook.model.js";
import examsRouter from "./routes/exams.route.js";

dotenv.config();

const app = express();

// 1. Trust Proxy & CORS First (Essential for Vercel Serverless)
app.set("trust proxy", 1);
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-shipping-signature"],
  }),
);

// 2. Security Headers (Allow CDN assets for Swagger UI & cross-origin images)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
  }),
);

app.use(express.json());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// 3. Cached MongoDB Connection Middleware for Serverless Cold Starts
let isConnected = false;
const connectDB = async () => {
  if (isConnected && mongoose.connection.readyState === 1) return;
  if (!process.env.MONGO_URI) return;

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  isConnected = true;
};

app.use(async (req, res, next) => {
  if (
    process.env.NODE_ENV === "test" ||
    req.path === "/api-docs" ||
    req.path === "/api-docs.json"
  ) {
    return next();
  }

  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    return res.status(503).json({
      status: "ERROR",
      message: "Database connection unavailable, please retry.",
    });
  }
});

// 4. Rate Limiter for Login Route (Skipped in test environment)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skip: () => process.env.NODE_ENV === "test",
  message: {
    status: "FAIL",
    message: "Too many login attempts, please try again after 15 minutes.",
  },
});
app.use("/api/users/login", authLimiter);

// 5. Health Check Endpoint
/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Check API server and database health status
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Server is healthy
 */
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    uptime: Math.floor(process.uptime()),
    database:
      mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED",
    timestamp: new Date().toISOString(),
  });
});

// 6. Swagger Interactive Documentation (CDN-backed for Vercel Serverless)
app.get("/api-docs.json", (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

app.get("/api-docs", (req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>E-Commerce & Course Management API Docs</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: "/api-docs.json",
        dom_id: "#swagger-ui",
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`);
});

// 7. System Observability & Cron Job Management Endpoints
app.get(
  "/api/system/cron-logs",
  verifyToken,
  allowedTo(userRoles.ADMIN, userRoles.MANAGER),
  async (req, res, next) => {
    try {
      const logs = await CronLog.find().sort({ createdAt: -1 }).limit(20);
      const webhooks = await WebhookEvent.find()
        .sort({ createdAt: -1 })
        .limit(20);
      res.json({ status: "success", data: { logs, webhooks } });
    } catch (err) {
      next(err);
    }
  },
);

app.post(
  "/api/system/cron-logs/run-now",
  verifyToken,
  allowedTo(userRoles.ADMIN),
  async (req, res, next) => {
    try {
      const log = await runOrderCleanup("MANUAL");
      res.json({ status: "success", data: { log } });
    } catch (err) {
      next(err);
    }
  },
);

// 8. External Webhooks (EasyPost & HMAC-Signed Carrier Webhooks)
/**
 * @swagger
 * /api/webhooks/shipping:
 *   post:
 *     summary: Receive EasyPost or HMAC-signed shipping status updates (Idempotent)
 *     tags: [Webhooks]
 *     parameters:
 *       - in: header
 *         name: x-shipping-signature
 *         required: false
 *         schema:
 *           type: string
 *         description: HMAC-SHA256 hex digest of the JSON payload (for custom carrier webhooks)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               eventId:
 *                 type: string
 *                 example: evt_ship_1001
 *               orderId:
 *                 type: string
 *                 example: 665f1a2b3c4d5e6f7a8b9c0d
 *               trackingNumber:
 *                 type: string
 *                 example: EZ2000000002
 *               status:
 *                 type: string
 *                 enum: [Shipped, Delivered, Cancelled]
 *               note:
 *                 type: string
 *                 example: Package arrived at distribution hub
 *     responses:
 *       200:
 *         description: Webhook processed or already handled (idempotent)
 *       401:
 *         description: Invalid HMAC signature
 */
app.post("/api/webhooks/shipping", handleShippingWebhook);

// 9. Application API Routes
app.use("/api/courses", coursesRouter);
app.use("/api/users", usersRouter);
app.use("/api/products", productsRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/exams", examsRouter);

// 10. 404 Not Found Handler
app.all("{*splat}", (req, res, next) => {
  return res.status(404).json({
    status: "ERROR",
    data: {
      msg: "route not found",
    },
  });
});

// 11. Global Error Handler
app.use((err, req, res, next) => {
  res.status(err.statusCode || 500).json({
    status: err.statusText || "ERROR",
    message: err.message || "something went wrong",
    code: err.statusCode || 500,
    data: null,
  });
});

// 12. Local Development Startup & Scheduled Cron Job
if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
  connectDB()
    .then(() => {
      console.log("Mongo db server started");
      startOrderCleanupJob();
      const port = process.env.PORT || 4000;
      app.listen(port, () => {
        console.log(`listening on port : ${port}`);
      });
    })
    .catch((err) => {
      console.error("Startup error:", err.message);
    });
}

export default app;
