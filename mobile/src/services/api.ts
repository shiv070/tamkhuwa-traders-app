import { AxiosError, create, isAxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export const api = create({ baseURL: API_BASE_URL, timeout: 60_000 });

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export type ApiError = { code: string; message: string };

export function getApiError(error: unknown): string {
  if (isAxiosError(error)) {
    const axiosError = error as AxiosError<{ error: ApiError }>;
    return axiosError.response?.data?.error?.message ?? (axiosError.code === 'ECONNABORTED' ? 'The server is taking longer than expected.' : 'Unable to reach the server.');
  }
  return 'An unexpected error occurred.';
}

export async function retryOnce<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (isAxiosError(error) && (error.code === 'ECONNABORTED' || !error.response)) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return request();
    }
    throw error;
  }
}
