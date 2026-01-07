import { logger } from "../config/logger";

const requiredEnvVars = [
  "NODE_ENV",
  "PORT",
  "SCRAPINGBEE_API_KEY",
  "SCRAPEDO_TOKEN",
];

export function checkEnvVariables() {
  const missingVars = requiredEnvVars.filter(
    (varName) => !process.env[varName]
  );

  if (missingVars.length > 0) {
    const errorMessage = `Missing required environment variables: ${missingVars.join(
      ", "
    )}`;
    logger.error(errorMessage);
    throw new Error(errorMessage);
  }

  // Minimal success confirmation
  logger.info("Environment validated");

  return true;
}
