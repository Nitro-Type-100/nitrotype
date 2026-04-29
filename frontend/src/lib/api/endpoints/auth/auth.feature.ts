import { AuthResponse } from "@/lib/api/endpoints/auth/auth.response";
import { ApiSuccess } from "@/lib/api/api";
import { apiFetch } from "@/lib/api/client";
import { API_URL, INTERNAL_API_URL } from "../../config";

export async function signInEmail(credentials: {
  email: string;
  password: string;
}) {
  // return apiFetch<AuthResponse>("/auth/sign-in/email", {
  //   method: "POST",
  //   body: JSON.stringify(credentials),
  // });
  const response = await fetch(`${INTERNAL_API_URL}/auth/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });
  const data = (await response.json()) as AuthResponse;
  return {
    ...data,
    _rawHeaders: response.headers,
  };
}

export function signUpEmail(credentials: {
  name: string;
  email: string;
  password: string;
}) {
  return apiFetch<ApiSuccess>("/auth/sign-up/email", {
    method: "POST",
    body: JSON.stringify(credentials),
  });
}

export async function signInProvider(credentials: {
  provider: string;
  providerId: string;
  name: string;
  email: string;
  emailVerified: boolean;
  avatarUrl?: string;
}) {
  const response = await fetch(`${INTERNAL_API_URL}/auth/provider`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });
  const data = (await response.json()) as AuthResponse;
  return {
    ...data,
    _rawHeaders: response.headers,
  };
}
