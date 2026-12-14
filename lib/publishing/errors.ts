export type PublishingErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'PAYMENT_REQUIRED'
  | 'CONFIGURATION'
  | 'NOT_IMPLEMENTED'
  | 'RATE_LIMITED'
  | 'UPSTREAM';

/** Errors that are safe to return to the client with a useful message. */
export class PublishingError extends Error {
  readonly code: PublishingErrorCode;
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(
    code: PublishingErrorCode,
    message: string,
    status?: number,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.name = 'PublishingError';
    this.code = code;
    this.status = status ?? defaultStatus[code];
    this.fields = fields;
  }
}

const defaultStatus: Record<PublishingErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  PAYMENT_REQUIRED: 402,
  CONFIGURATION: 503,
  NOT_IMPLEMENTED: 501,
  RATE_LIMITED: 429,
  UPSTREAM: 502,
};
