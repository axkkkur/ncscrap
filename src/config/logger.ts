import winston from "winston";
import "winston-daily-rotate-file";

// Check if we're in production
const isProduction = process.env.NODE_ENV === "production";

// Create winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: "automated-socials" },
  transports: [
    // Console transport - ENABLED for debugging
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, ...rest }) => {
          // Helper function to safely stringify objects with circular references
          const safeStringify = (obj: any): string => {
            const seen = new WeakSet();
            return JSON.stringify(obj, (key, value) => {
              // Skip circular references
              if (typeof value === "object" && value !== null) {
                if (seen.has(value)) {
                  return "[Circular]";
                }
                seen.add(value);
              }
              // Remove common problematic objects
              if (value instanceof Error) {
                return {
                  name: value.name,
                  message: value.message,
                  stack: value.stack,
                  ...(value as any).code && { code: (value as any).code }
                };
              }
              // Remove request/response objects that might have circular references
              if (value && typeof value === "object" && value.constructor) {
                const constructorName = value.constructor.name;
                if (constructorName === "ClientRequest" ||
                    constructorName === "IncomingMessage" ||
                    constructorName === "TLSSocket" ||
                    constructorName === "HTTPParser") {
                  return `[${constructorName}]`;
                }
              }
              return value;
            }, 2);
          };

          return `${timestamp} ${level}: ${message} ${
            Object.keys(rest).length ? safeStringify(rest) : ""
          }`;
        })
      ),
    }),

    // File transport for errors
    new winston.transports.DailyRotateFile({
      filename: "logs/error-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      level: "error",
      maxSize: "20m",
      maxFiles: "14d",
    }),

    // File transport for all logs
    new winston.transports.DailyRotateFile({
      filename: "logs/combined-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      maxSize: "20m",
      maxFiles: "14d",
    }),
  ],
});

export { logger };
