import { Request, Response, NextFunction } from "express";

// Lazily load ESM-only p-limit via dynamic import to work in CommonJS builds
let limiterPromise: Promise<any> | null = null;

function getLimiter() {
  if (!limiterPromise) {
    // Use Function constructor to prevent TypeScript from converting dynamic import to require()
    // This ensures the dynamic import is preserved in the compiled CommonJS output
    limiterPromise = new Function('return import("p-limit")')().then((mod: any) => {
      const createLimit = (mod as any).default || (mod as any);
      return createLimit(200); // Allow only 200 concurrent requests
    });
  }
  return limiterPromise;
}

export async function concurrencyLimiter(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const limit = await getLimiter();
    limit(() => {
      return new Promise<void>((resolve) => {
        res.on("finish", resolve); // Release slot after response finishes
        next();
      });
    }).catch(() => {
      res.status(503).json({ error: "Server busy, try again later" });
    });
  } catch (error) {
    // On unexpected limiter load failure, do not block the request pipeline
    next();
  }
}
