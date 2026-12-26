const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export interface ApiFieldError {
  path: string;
  message: string;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly details?: ApiFieldError[];
  readonly code?: string;

  constructor(status: number, message: string, details?: ApiFieldError[], code?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

type ApiOptions = RequestInit & {
  token?: string;
};

export type ApiRequestOptions = Omit<ApiOptions, "token">;

const parseFieldErrors = (value: unknown): ApiFieldError[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const errors = value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const record = item as Record<string, unknown>;
    const message = typeof record.message === "string" ? record.message : "";

    if (!message) {
      return [];
    }

    return [
      {
        path: typeof record.path === "string" ? record.path : "",
        message,
      },
    ];
  });

  return errors.length > 0 ? errors : undefined;
};

const readJsonBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();

  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return {};
  }
};

export async function apiRequest<T>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  const { token, headers, ...rest } = options;

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  const data = await readJsonBody(response);

  if (!response.ok) {
    const body =
      data && typeof data === "object"
        ? (data as Record<string, unknown>)
        : {};
    const message =
      typeof body.message === "string" ? body.message : "Something went wrong";

    throw new ApiRequestError(
      response.status,
      message,
      parseFieldErrors(body.details),
      typeof body.code === "string" ? body.code : undefined,
    );
  }

  return data as T;
}

export const getApiMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string => {
  if (!(error instanceof Error)) return fallback;

  // Prefer server-provided messages (already user-safe) whenever they exist.
  if (error instanceof ApiRequestError) {
    const message = error.message.trim();
    if (message) return message;
    if (error.status === 401) return "Your session has expired. Please sign in again.";
    if (error.status === 403) return "You don't have permission to perform this action.";
    if (error.status === 429) return "Too many requests. Please wait a moment and try again.";
    if (error.status >= 500) return "The server is temporarily unavailable. Please try again.";
    return fallback;
  }

  // fetch() rejects with a generic TypeError when the network is unreachable.
  // Surface a friendly message instead of the browser's technical wording.
  const message = error.message.trim();
  const lower = message.toLowerCase();
  if (
    error.name === "TypeError" ||
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("network request failed")
  ) {
    return "Unable to reach the server. Check your connection and try again.";
  }
  if (error.name === "AbortError") {
    return "The request took too long. Please try again.";
  }

  return message || fallback;
};

export const getApiFieldErrors = (error: unknown): Record<string, string> => {
  if (!(error instanceof ApiRequestError)) {
    return {};
  }

  const errors: Record<string, string> = {};

  for (const detail of error.details ?? []) {
    if (detail.path && !errors[detail.path]) {
      errors[detail.path] = detail.message;
    }
  }

  return errors;
};
