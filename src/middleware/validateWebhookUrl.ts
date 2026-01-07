import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { BadRequestError } from "../core/ApiError";

const schema = Joi.object({
  url: Joi.string().uri().required().messages({
    "string.base": "URL must be a string",
    "string.empty": "URL is required",
    "string.uri": "Invalid URL format",
    "any.required": "URL is required",
  }),
});

/**
 * Middleware to validate the URL parameter for the webhook endpoint
 */
export default async (req: Request, res: Response, next: NextFunction) => {
  try {
    await schema.validateAsync(req.body);
    next();
  } catch (error) {
    next(new BadRequestError((error as Error).message));
  }
};
