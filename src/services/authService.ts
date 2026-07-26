import { api } from './api1.ts';
import { User, UserRole } from '../types/User';

export const loginUser = async (email: string, password: string) => {
  const result = await api.login(email, password);
  return {
    id: result.id,
    email,
    role: result.role || 'farmer',
    displayName: result.displayName,
    createdAt: new Date(),
  };
};

export const registerUser = async (
  email: string,
  password: string,
  role: UserRole,
  displayName?: string
) => {
  const result = await api.register(email, password, displayName);
  const user: User = {
    id: result.id,
    email,
    role: result.role || role,
    displayName: result.displayName || displayName,
    createdAt: new Date(),
  };
  return user;
};

export const logoutUser = async () => {
  // Clear any user session data
  return Promise.resolve();
};
