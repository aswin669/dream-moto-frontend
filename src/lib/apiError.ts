export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PRICE_CHANGED"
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

/** "Invalid coupon payload" says nothing; the first field's own message does. */
function fieldMessage(json: ApiErrorPayload | null): string | undefined {
  if (!/^Invalid .*(payload|parameters)$/i.test(json?.message ?? "")) return undefined;
  const fields = json?.details?.fieldErrors as Record<string, string[] | undefined> | undefined;
  const first = Object.entries(fields ?? {}).find(([, messages]) => messages?.length);
  if (!first) return undefined;
  const name = first[0].replace(/([A-Z])/g, " $1").toLowerCase();
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}: ${first[1]![0]}`;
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
    fieldMessage(json) ||
    json?.message ||
    json?.error ||
    fallbackMessage ||
    `Request failed with status ${resStatus}`;
  return new ApiError(message, resStatus, code, json?.details);
}
