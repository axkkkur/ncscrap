import { Request, Response, NextFunction } from "express";
import { ApiError, ErrorType, InternalError } from "../core/ApiError";
import { logger } from "../config/logger";
import { environment } from "../config/config";

// Helper function to extract safe error information for logging
function getSafeErrorInfo(err: any): any {
  if (!err) return err;

  const safeError: any = {
    error: err.message || String(err),
    name: err.name,
    stack: err.stack,
  };

  // Extract axios-specific error information
  if (err.isAxiosError) {
    safeError.isAxiosError = true;
    safeError.code = err.code;
    safeError.status = err.response?.status;
    safeError.statusText = err.response?.statusText;
    safeError.url = err.config?.url;
    safeError.method = err.config?.method;
  } else if (err.code) {
    safeError.code = err.code;
  }

  return safeError;
}

function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (err instanceof ApiError) {
    ApiError.handle(err, res);
    if (err.type === ErrorType.INTERNAL)
      logger.error(
        `500 - ${err.message} - ${req.originalUrl} - ${req.method} - ${req.ip}`
      );
  } else {
    logger.error(
      `500 - ${err.message} - ${req.originalUrl} - ${req.method} - ${req.ip}`
    );
    // Log detailed error information
    logger.error(getSafeErrorInfo(err));

    if (environment === "development") {
      return res.status(500).send(err);
    }
    ApiError.handle(new InternalError(), res);
  }
}

export default errorHandler;
