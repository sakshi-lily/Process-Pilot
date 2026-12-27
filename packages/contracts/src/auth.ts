import { z } from "zod";
import type { Role } from "./permissions";
import { isTimeZone } from "./time-zone";

const email = z.string().trim().toLowerCase().max(254, "That address is too long.").pipe(z.email("Enter an email address, like name@company.com."));
const newPassword = z.string().min(10, "Use at least 10 characters.").max(128, "Use at most 128 characters.");
const personName = z.string().trim().min(1, "Enter your name.").max(80, "Use at most 80 characters.");
export const organizationName = z.string().trim().min(2, "Use at least 2 characters.").max(80, "Use at most 80 characters.");
export const timeZone = z.string().max(64).refine(isTimeZone, "Choose a time zone from the list.");
const linkToken = z.string().min(20).max(200);

export const registerInput = z.object({ name: personName, organizationName, email, password: newPassword, timezone: timeZone.default("UTC") });
export const loginInput = z.object({ email, password: z.string().min(1, "Enter your password.").max(128) });
export const forgotPasswordInput = z.object({ email });
export const resetPasswordInput = z.object({ token: linkToken, password: newPassword });
export const verifyEmailInput = z.object({ token: linkToken });
export const profileInput = z.object({ name: personName });

export interface Membership { id: string; name: string; role: Role }
export interface CurrentUser {
  user: { id: string; name: string; email: string; emailVerified: boolean };
  organizations: Membership[];
}
export interface RegisterResult { verificationEmailSent: boolean }
