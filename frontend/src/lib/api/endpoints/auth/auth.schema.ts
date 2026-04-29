import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Password não pode estar vazia"),
});

export const signUpSchema = z.object({
  email: z.string().email("Email inválido"),

  name: z.string().min(2, "Nome muito curto").max(100, "Nome muito longo"),

  password: z
    .string()
    .min(8, "Password deve ter pelo menos 8 caracteres")
    .regex(/^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])/, {
      message: "Password deve ter 1 maiúscula, 1 número e 1 caracter especial",
    }),
});
