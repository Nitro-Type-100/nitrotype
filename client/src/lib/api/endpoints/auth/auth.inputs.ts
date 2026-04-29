import { z } from "zod";
import { signInSchema, signUpSchema } from "./auth.schema";

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
