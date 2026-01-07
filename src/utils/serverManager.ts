import { logger } from "../config/logger";
import { getServerPort } from "./serverStartup";

/**
 * Server management utilities
 */

/**
 * Start the server with error handling
 */
export function startServer(app: any): void {
  const serverPort = getServerPort();

  app
    .listen(serverPort, "0.0.0.0", () => {
      logger.info(
        `Server running on port: ${serverPort} and bound to all interfaces`
      );
    })
    .on("error", (e: Error) => logger.error(e.message));
}

/**
 * Start server with fallback error handling
 */
export function startServerWithFallback(app: any): void {
  const fallbackPort = getServerPort();

  app
    .listen(fallbackPort, "0.0.0.0", () => {
      logger.info(
        `Server running on port: ${fallbackPort} and bound to all interfaces`
      );
    })
    .on("error", (e: Error) => {
      logger.error(`Cannot start server: ${e.message}`);
      process.exit(1);
    });
}
