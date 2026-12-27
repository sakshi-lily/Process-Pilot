import type { Mail } from "../../lib/mailer";

// Tokens follow the #, which browsers keep to themselves: it reaches no server log and no other site.
export const verificationEmail = (appUrl: string, to: string, token: string): Mail => ({
  to, subject: "Confirm your email for ProcessPilot",
  text: `Confirm this address to finish setting up your account:\n\n${appUrl}/verify-email#${token}\n\nThe link works for 24 hours. If you didn't create a ProcessPilot account, ignore this email.\n`,
});

export const passwordResetEmail = (appUrl: string, to: string, token: string): Mail => ({
  to, subject: "Reset your ProcessPilot password",
  text: `Choose a new password:\n\n${appUrl}/reset-password#${token}\n\nThe link works once, for 1 hour. If you didn't ask for this, ignore this email. Your password hasn't changed.\n`,
});
