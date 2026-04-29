import { ApiEnvelope } from "../../api";
import { UserRole, UserStatus } from "../user/user.type";

interface AuthData {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    avatarUrl?: string; // Mantendo plano para compatibilidade com NextAuth
  };
  accessToken: string;
}

export type AuthResponse = ApiEnvelope<AuthData>;
