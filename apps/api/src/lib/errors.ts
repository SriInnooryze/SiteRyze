export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Per-field problems, e.g. [{ path: "email", message: "Enter a valid email" }]. */
    public issues?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`);
export const badRequest = (message: string, code = "BAD_REQUEST") => new AppError(400, code, message);
export const unauthorized = (message = "Login required", code = "UNAUTHENTICATED") =>
  new AppError(401, code, message);
