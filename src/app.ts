import express from "express";
import cors from "cors";
import { logger } from "./config/logger";
import errorHandler from "./middleware/errorHandler";
import requestLogger from "./middleware/requestLogger";
import router from "./routes";
import { NotFoundError } from "./core/ApiError";
import "dotenv/config";
import { concurrencyLimiter } from "./middleware/concurrencyLimiter";

process.on("uncaughtException", (e) => {
  logger.error("Uncaught Exception:", {
    error:
      e instanceof Error
        ? {
            message: e.message,
            stack: e.stack,
            name: e.name,
          }
        : String(e),
  });
});

// Also handle unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection:", {
    reason:
      reason instanceof Error
        ? {
            message: reason.message,
            stack: reason.stack,
            name: reason.name,
          }
        : String(reason),
    promise,
  });
});

const app = express();

app.use(cors({ origin: "*", optionsSuccessStatus: 200 }));

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(
  express.urlencoded({ limit: "10mb", extended: true, parameterLimit: 50000 })
);

app.use(concurrencyLimiter);
// Request logger middleware should be after body parsing
app.use(requestLogger);

app.use("/api", router);

app.get("/", (req, res) => {
  res.send("Socials API is running");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
    version: process.env.npm_package_version || "1.0.0",
  });
});

// catch 404 and forward to error handler
app.use((req, res, next) => next(new NotFoundError()));

// @ts-ignore
app.use(errorHandler);

export default app;

// Start scraper Kafka consumer in background
import { scraperConsumer } from "./kafka/scraper/consumer";
(async () => {
  try {
    await scraperConsumer.start();
  } catch (err) {
    console.error("Failed to start scraper consumer", err);
  }
})();
