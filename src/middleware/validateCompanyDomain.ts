import { Request, Response, NextFunction } from 'express';
import { BadRequestError } from '../core/ApiError';

/**
 * Middleware to validate company domain
 */
const validateCompanyDomain = (req: Request, res: Response, next: NextFunction) => {
  const { companyDomain } = req.body;

  if (!companyDomain) {
    throw new BadRequestError('Company domain is required');
  }

  if (typeof companyDomain !== 'string') {
    throw new BadRequestError('Company domain must be a string');
  }

  // Basic domain validation
  const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.([a-zA-Z]{2,}|[a-zA-Z]{2,}\.[a-zA-Z]{2,})$/;
  if (!domainRegex.test(companyDomain)) {
    throw new BadRequestError('Invalid company domain format');
  }

  next();
};

export default validateCompanyDomain;
