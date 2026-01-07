import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { BadRequestError } from "../core/ApiError";

const urlsSchema = Joi.object({
  urls: Joi.alternatives().try(
    Joi.string().uri().required(),
    Joi.array().items(Joi.string().uri()).min(1).required()
  ).required().messages({
    "string.uri": "URL must be a valid URI",
    "array.base": "URLs must be an array of valid URIs",
    "array.min": "At least one URL is required",
    "any.required": "URLs are required",
  }),
});

const validateUrlsList = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await urlsSchema.validateAsync(req.body);
    next();
  } catch (error) {
    next(new BadRequestError((error as Error).message));
  }
};

export default validateUrlsList;
