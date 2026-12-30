import { useAuthStore } from "@/store/useAuthStore";
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";

const api: AxiosInstance = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
});

const REFRESH_URL = "/auth/refresh";
const NO_REFRESH_ON_401 = [
  REFRESH_URL,
  "/auth/login",
  "/auth/register",
  "/auth/me",
];

let isRefreshing = false;
type RefreshSubscriber = {
  onSuccess: () => void;
  onFailure: (error: unknown) => void;
};
let refreshSubscribers: RefreshSubscriber[] = [];

const subscribeTokenRefresh = (sub: RefreshSubscriber) => {
  refreshSubscribers.push(sub);
};
const onRefreshSuccess = () => {
  refreshSubscribers.forEach((sub) => sub.onSuccess());
  refreshSubscribers = [];
};
/** Reject queued requests too — otherwise they hang on "Saving..." forever. */
const onRefreshFailure = (error: unknown) => {
  refreshSubscribers.forEach((sub) => sub.onFailure(error));
  refreshSubscribers = [];
};

interface RetriableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

const refreshClient = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (typeof window === "undefined") return config;
  const token = useAuthStore.getState().tokens?.accessToken;
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error?.config as RetriableRequestConfig | undefined;
    const status = error?.response?.status;

    if (status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    const reqUrl = originalRequest.url ?? "";

    if (NO_REFRESH_ON_401.some((p) => reqUrl.includes(p))) {
      // await handleLogout();
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      // await handleLogout();
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        subscribeTokenRefresh({
          onSuccess: () => resolve(api(originalRequest)),
          onFailure: reject,
        });
      });
    }
    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const refreshResponse = await refreshClient.post(REFRESH_URL);
      const refreshedUser = (refreshResponse.data as any)?.data?.user;
      const refreshedTokens = (refreshResponse.data as any)?.data?.tokens;
      if (refreshedUser && refreshedTokens) {
        useAuthStore.getState().setFromRefresh({
          user: refreshedUser,
          tokens: refreshedTokens,
        });
      }
      isRefreshing = false;
      onRefreshSuccess();
      return api(originalRequest);
    } catch (e) {
      isRefreshing = false;
      onRefreshFailure(e);
      // await handleLogout();
      return Promise.reject(e);
    }
  },
);

export default api;
