export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | string;

export interface ApiErrorPayload {
  status?: string;
  code?: ApiErrorCode;
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
}

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode = "API_ERROR",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function buildApiError(
  resStatus: number,
  json: ApiErrorPayload | null,
  fallbackMessage?: string
): ApiError {
  const defaultCodeByStatus: Record<number, ApiErrorCode> = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
  };
  const code = json?.code || defaultCodeByStatus[resStatus] || "API_ERROR";
  const message =
    json?.message ||
    json?.error ||
    fallbackMessage ||
    `Request failed with status ${resStatus}`;
  return new ApiError(message, resStatus, code, json?.details);
}
