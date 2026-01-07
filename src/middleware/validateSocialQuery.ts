import { Request, Response, NextFunction } from "express";
import Joi from "joi";
import { BadRequestError } from "../core/ApiError";
import { SOCIAL_PLATFORMS } from "../constants/socials";

const querySchema = Joi.object({
  query: Joi.alternatives()
    .try(
      Joi.string().domain().required(),
      Joi.array().items(Joi.string().domain()).min(1).required()
    )
    .required()
    .messages({
      "string.domain": "Query must be a valid domain name",
      "array.base": "Queries must be an array of valid domain names",
      "array.min": "At least one query domain is required",
      "any.required": "Query is required",
    }),
  invalidate: Joi.boolean().optional().messages({
    "boolean.base": "Invalidate must be a boolean value (true/false)",
  }),
  social: Joi.string()
    .valid(...SOCIAL_PLATFORMS)
    .optional()
    .messages({
      "any.only": `Social platform must be one of: ${SOCIAL_PLATFORMS.join(
        ", "
      )}`,
    }),
});

const validateQuery = (req: Request, res: Response, next: NextFunction) => {
  const { error } = querySchema.validate(req.body);
  if (error) {
    return next(new BadRequestError(error.details[0].message));
  }
  next();
};

export default validateQuery;
