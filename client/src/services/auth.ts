import { post, get, put } from "./api";
import type { User } from "@/types";

export interface AuthResponse {
  success: boolean;
  user: User;
  accessToken: string;
  refreshToken: string;
}

export const authService = {
  login: (email: string, password: string) =>
    post<AuthResponse>("/auth/login", { email, password }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    phone?: string;
    hospitalId?: string;
  }) => post<AuthResponse>("/auth/register", payload),

  me: () => get<{ success: boolean; user: User }>("/auth/me"),

  updateMe: (payload: { name?: string; phone?: string; avatar?: string; avatarPublicId?: string }) =>
    put<{ success: boolean; user: User }>("/auth/me", payload),

  deleteMe: () =>
    import("./api").then(({ api }) =>
      api.delete<{ success: boolean; message: string }>("/auth/me").then(r => r.data)
    ),

  refresh: (refreshToken: string) =>
    post<{ success: boolean; accessToken: string }>("/auth/refresh", { refreshToken }),

  logout: () => post<{ success: boolean }>("/auth/logout"),
};
