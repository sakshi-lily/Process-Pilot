import type { ApiEnv } from "@processpilot/config";
import nodemailer from "nodemailer";
import { AppError } from "./errors";

export interface Mail { to: string; subject: string; text: string }
export interface Mailer { configured: boolean; send(mail: Mail): Promise<void> }

export function createSmtpMailer(env: ApiEnv): Mailer {
  if (!env.SMTP_HOST) {
    return { configured: false, send: () => Promise.reject(new AppError("MAIL_NOT_CONFIGURED", "Email isn't set up on this server, so we can't send that message.")) };
  }
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port: env.SMTP_PORT, secure: env.SMTP_PORT === 465,
    // Everywhere but a developer's own machine, refuse to send in the clear.
    requireTLS: env.NODE_ENV === "production",
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000, socketTimeout: 20_000,
  });
  return {
    configured: true,
    async send(mail) {
      try { await transport.sendMail({ from: env.EMAIL_FROM, ...mail }); }
      catch (cause) { throw new AppError("MAIL_FAILED", "The email couldn't be sent. Try again in a few minutes.", { cause }); }
    },
  };
}
