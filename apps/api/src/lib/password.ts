import { argon2 as argon2Callback, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const argon2 = promisify(argon2Callback);
const COST = { memory: 19_456, passes: 2, parallelism: 1 };

const derive = (password: string, nonce: Buffer, cost: typeof COST) => argon2("argon2id", { message: password, nonce, tagLength: 32, ...cost });

/** Stored as argon2id$memory$passes$parallelism$salt$hash, so the cost can rise without breaking old passwords. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, COST);
  return ["argon2id", COST.memory, COST.passes, COST.parallelism, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<{ valid: boolean; outdated: boolean }> {
  const [, memory, passes, parallelism, salt, hash] = stored.split("$");
  const cost = { memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism) };
  const actual = await derive(password, Buffer.from(salt!, "base64url"), cost);
  const outdated = cost.memory !== COST.memory || cost.passes !== COST.passes || cost.parallelism !== COST.parallelism;
  return { valid: timingSafeEqual(actual, Buffer.from(hash!, "base64url")), outdated };
}

/** Checked when no account matches, so that a missing account takes as long as a wrong password. */
export const DECOY_HASH = await hashPassword(randomBytes(16).toString("hex"));
