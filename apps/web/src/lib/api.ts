import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { useAuth, type Session } from "@/store/auth";

/** Same-origin: Next.js rewrites /api/* to the Express API, so the refresh cookie just works. */
export const api = axios.create({ baseURL: "/api", withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<Session> | null = null;

/** One shared refresh call, even if ten requests fail with 401 at the same time. */
export function refreshSession(): Promise<Session> {
  refreshing ??= axios
    .post<Session>("/api/auth/refresh", null, { withCredentials: true })
    .then((res) => {
      useAuth.getState().setSession(res.data);
      return res.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

// Silent refresh: on 401, refresh once and replay the request (the LeadRyze pattern).
api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as RetryConfig | undefined;
  const isAuthCall = original?.url?.startsWith("/auth/");
  if (error.response?.status !== 401 || !original || original._retried || isAuthCall) throw error;

  original._retried = true;
  try {
    await refreshSession();
  } catch {
    useAuth.getState().clear();
    if (typeof window !== "undefined") window.location.href = "/login";
    throw error;
  }
  return api(original);
});

export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { error?: { message?: string; issues?: { path: string; message: string }[] } } | undefined;
    const issue = data?.error?.issues?.[0];
    if (issue) return `${issue.path ? issue.path + ": " : ""}${issue.message}`;
    if (data?.error?.message) return data.error.message;
  }
  return "Something went wrong";
}

export const mediaUrl = (id: string) => `/api/media/${id}/file`;
