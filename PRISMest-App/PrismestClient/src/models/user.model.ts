export interface User {
  id: string;
  username: string;
  email: string;
  fullName?: string;
  isActive: boolean;
  createdAt: Date;
  lastLoginAt?: Date;
  roles: string[];
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  username: string;
  email: string;
  fullName?: string;
  roles: string[];
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  fullName?: string;
}

export interface CreateUserDto {
  username: string;
  email: string;
  password: string;
  fullName?: string;
  roles: string[];
}

export interface UpdateUserDto {
  email: string;
  fullName?: string;
  isActive: boolean;
  roles: string[];
}

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

// Role interface for reference
export interface Role {
  id: string;
  name: string;
  description?: string;
}
