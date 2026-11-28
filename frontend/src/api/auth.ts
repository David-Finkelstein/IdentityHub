import { api, type MeResponse } from './client';

export async function login(email: string, password: string) {
  const { data } = await api.post<MeResponse>('/auth/login', { email, password });
  return data;
}

export async function register(email: string, password: string, name?: string) {
  const { data } = await api.post<MeResponse>('/auth/register', {
    email,
    password,
    name,
  });
  return data;
}

export async function logout() {
  await api.post('/auth/logout');
}

export async function fetchMe() {
  const { data } = await api.get<MeResponse>('/auth/me');
  return data;
}