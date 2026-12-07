import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ApiResponse } from '@types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api`,
      headers: { 'Content-Type': 'application/json' },
      withCredentials: true,
    });

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const tenantId = localStorage.getItem('tenantId');
        if (tenantId && config.headers) {
          config.headers['x-tenant-id'] = tenantId;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ApiResponse<any>>) => {
        if (error.response?.status === 401) {
          localStorage.removeItem('tenantId');
          window.location.href = '/login';
        }
        return Promise.reject(error.response?.data?.error || error.message);
      }
    );
  }

  async get<T>(url: string, params?: Record<string, unknown>) {
    const response = await this.client.get<ApiResponse<T>>(url, { params });
    return response.data.data as T;
  }

  async post<T>(url: string, data?: unknown) {
    const response = await this.client.post<ApiResponse<T>>(url, data);
    return response.data.data as T;
  }

  async patch<T>(url: string, data?: unknown) {
    const response = await this.client.patch<ApiResponse<T>>(url, data);
    return response.data.data as T;
  }

  async delete<T>(url: string) {
    const response = await this.client.delete<ApiResponse<T>>(url);
    return response.data.data as T;
  }

  async getPaginated<T>(url: string, params?: Record<string, unknown>) {
    const response = await this.client.get<ApiResponse<T[]>>(url, { params });
    return {
      data: response.data.data || [],
      meta: response.data.meta || { pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } },
    };
  }
}

export const api = new ApiClient();