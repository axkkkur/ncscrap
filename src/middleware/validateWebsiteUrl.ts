import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { BadRequestError } from "../core/ApiError";

const schema = Joi.object({
  websiteUrl: Joi.alternatives().try(
    Joi.string().uri().required(),
    Joi.array().items(Joi.string().uri()).min(1).required()
  ).required().messages({
      "string.base": "Website URL must be a string",
      "string.empty": "Website URL is required",
      "string.uri": "Invalid website URL format",
    "array.base": "Website URLs must be an array of valid URLs",
    "array.min": "At least one website URL is required",
      "any.required": "Website URL is required",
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
