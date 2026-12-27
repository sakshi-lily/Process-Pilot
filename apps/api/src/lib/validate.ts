import type { z } from "zod";
import { AppError } from "./errors";

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const details = result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
  throw new AppError("VALIDATION_FAILED", details.length === 1 ? details[0]!.message : "Some fields need attention.", { details });
}
