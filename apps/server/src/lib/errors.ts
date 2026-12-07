export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function badRequest(message: string, details?: unknown): HttpError {
  return new HttpError(400, "bad_request", message, details);
}

export function unauthorized(message = "Sign in to continue."): HttpError {
  return new HttpError(401, "unauthorized", message);
}

export function forbidden(message = "You do not have access to this."): HttpError {
  return new HttpError(403, "forbidden", message);
}

export function notFound(message = "Not found."): HttpError {
  return new HttpError(404, "not_found", message);
}

export function conflict(message: string, details?: unknown): HttpError {
  return new HttpError(409, "conflict", message, details);
}
