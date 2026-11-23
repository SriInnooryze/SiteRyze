import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

/** Parses body/params/query with Zod. Invalid input -> ZodError -> 400 in errorHandler. */
export const validate =
  (schemas: { body?: ZodTypeAny; params?: ZodTypeAny; query?: ZodTypeAny }) =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params) as Request["params"];
      if (schemas.query) req.query = schemas.query.parse(req.query) as Request["query"];
      next();
    } catch (err) {
      next(err);
    }
  };
