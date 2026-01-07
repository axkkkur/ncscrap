import { logger } from "../config/logger";
import { port, environment, logDirectory } from "../config/config";
import { checkEnvVariables } from "./configCheck";
import fs from "fs";
import path from "path";
import os from "os";

/**
 * Utility functions for server startup and initialization
 */

/**
 * Print startup banner with system information
 */
export function printStartupBanner(): void {
  logger.info(`Server starting (env=${environment}, node=${process.version})`);
}

/**
 * Log configuration information
 */
export function logConfiguration(): void {}

/**
 * Initialize log directory
 */
export function initializeLogDirectory(): void {
  try {
    const dir = logDirectory || path.resolve("logs");
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (error) {
    logger.error(`Log directory error: ${error}`);
  }
}

/**
 * Initialize server startup process
 */
export function initializeServer(): void {
  // Print startup banner
  printStartupBanner();

  // Log configuration
  logConfiguration();

  // Initialize log directory
  initializeLogDirectory();

  // Check environment variables
  checkEnvVariables();
}

/**
 * Get server port with fallback
 */
export function getServerPort(): number {
  return typeof port === "string" ? parseInt(port, 10) : port || 3000;
}
