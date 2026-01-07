import { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger";

const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  // Log the incoming request details
  logger.info(`Incoming Request: ${req.method} ${req.originalUrl} - ${req.ip}`);

  // Only log request body if it exists and isn't empty
  if (req.body && Object.keys(req.body).length > 0) {
    logger.info(`Request Body: ${JSON.stringify(req.body)}`);
  }

  // Capture the original send method
  const originalSend = res.send;

  // Override the send method to log the response body
  res.send = function (body) {
    // Log the response body in a consistent way
    try {
      // Try to parse JSON responses
      const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
      logger.info(`Response Body: ${bodyStr.length > 500 ? bodyStr.substring(0, 500) + '...' : bodyStr}`);
    } catch (e) {
      logger.info(`Response Body: [Non-stringifiable response]`);
    }
    return originalSend.call(this, body);
  };

  // Listen for the response to finish
  res.on("finish", () => {
    logger.info(
      `Response: ${res.statusCode} ${req.method} ${req.originalUrl} - ${req.ip}`
    );
  });

  next();
};

export default requestLogger;
