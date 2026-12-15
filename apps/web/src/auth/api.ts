import { apiRequest, isApiError } from '../api/client';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarColor: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<User | null> {
  try {
    return await apiRequest<User>('/auth/me', signal ? { signal } : {});
  } catch (error) {
    if (isApiError(error, 401)) return null;
    throw error;
  }
}

export function login(credentials: Credentials): Promise<User> {
  return apiRequest<User>('/auth/login', { method: 'POST', body: credentials });
}

export interface NewAccount extends Credentials {
  name: string;
}

export function register(account: NewAccount): Promise<User> {
  return apiRequest<User>('/auth/register', { method: 'POST', body: account });
}

export function logout(): Promise<void> {
  return apiRequest<undefined>('/auth/logout', { method: 'POST' });
}
