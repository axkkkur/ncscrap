import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { BadRequestError } from "../core/ApiError";

const schema = Joi.object({
  companyName: Joi.alternatives().try(
    Joi.string().required().min(2).max(100),
    Joi.array().items(Joi.string().min(2).max(100)).min(1).required()
  ).required().messages({
      "string.base": "Company name must be a string",
      "string.empty": "Company name is required",
      "string.min": "Company name must be at least 2 characters long",
      "string.max": "Company name must be at most 100 characters long",
    "array.base": "Company names must be an array of strings",
    "array.min": "At least one company name is required",
      "any.required": "Company name is required",
    }),
});

export default async (req: Request, res: Response, next: NextFunction) => {
  try {
    await schema.validateAsync(req.body);
    next();
  } catch (error) {
    next(new BadRequestError((error as Error).message));
  }
}; 