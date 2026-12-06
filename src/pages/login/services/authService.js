import apiClient from '@/utility/Http';
import { decryptData } from '@/utility/crypto';

export const loginApi = async (credentials) => {
  const response = await apiClient.post('/auth/login', credentials);
  return response.data;
};

export const logoutApi = async () => {
  // this device's refresh token: the server signs out only this device
  const readToken = () => {
    try { const enc = localStorage.getItem('_v_rt'); return enc ? decryptData(enc) || '' : ''; } catch { return ''; }
  };
  const refreshToken = readToken();
  const response = await apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {});
  return response.data;
};

export const changePasswordApi = async (data) => {
  const response = await apiClient.put('/auth/change-password', data);
  return response.data;
};

export const forgotPasswordApi = async (emailData) => {
  const response = await apiClient.post('/auth/forgot-password', emailData);
  return response.data;
};

export const resetPasswordApi = async (resetToken, data) => {
  const response = await apiClient.put(`/auth/reset-password/${resetToken}`, data);
  return response.data;
};

