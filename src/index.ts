import { logger } from "./config/logger";
import app from "./app";
import { connectToDatabase } from "./config/database";
import { initializeServer } from "./utils/serverStartup";
import { startServer, startServerWithFallback } from "./utils/serverManager";

// Initialize server startup process
initializeServer();

// Connect to MongoDB and start server
connectToDatabase()
  .then((connected) => {
    if (!connected) {
      logger.warn("Starting server without database connection");
    }
    startServer(app);
  })
  .catch((error) => {
    logger.error(`Failed to initialize server: ${error}`);
    logger.warn("Starting server despite initialization errors");
    startServerWithFallback(app);
  });
