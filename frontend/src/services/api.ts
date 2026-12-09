import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { ApiResponse } from '@types';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const TOKEN_STORAGE_KEY = 'convention_saas_jwt';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api`,
      headers: { 'Content-Type': 'application/json' },
    });

    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem(TOKEN_STORAGE_KEY);
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ApiResponse<unknown>>) => {
        if (error.response?.status === 401) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error.response?.data?.error || { message: error.message });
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

  async put<T>(url: string, data?: unknown) {
    const response = await this.client.put<ApiResponse<T>>(url, data);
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

  async changePassword(currentPassword: string, newPassword: string) {
    return this.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword });
  }

  async forgotPassword(email: string) {
    return this.post<{ message: string }>('/auth/forgot-password', { email });
  }

  async resetPassword(token: string, password: string) {
    return this.post<{ message: string }>('/auth/reset-password', { token, password });
  }

  async uploadOrgLogo(file: File) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await this.client.post<ApiResponse<{ logo: string }>>('/upload/org-logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data as { logo: string };
  }

  async uploadHallPhotos(hallId: string, files: File[]) {
    const formData = new FormData();
    formData.append('hallId', hallId);
    files.forEach((f) => formData.append('photos', f));
    const response = await this.client.post<ApiResponse<{ photos: string[] }>>('/upload/hall-photos', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data as { photos: string[] };
  }

  async deleteHallPhoto(hallId: string, photoIndex: number) {
    const formData = new FormData();
    formData.append('hallId', hallId);
    const response = await this.client.delete<ApiResponse<{ photos: string[] }>>(`/upload/hall-photos/${photoIndex}`, {
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data as { photos: string[] };
  }
}

export const api = new ApiClient();
