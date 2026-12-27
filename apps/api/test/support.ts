import type { AddressInfo } from "node:net";
import { after, before } from "node:test";
import { createLogger, loadApiEnv } from "@processpilot/config";
import type { CurrentUser } from "@processpilot/contracts";
import { createDatabase, type Database } from "@processpilot/db";
import { Redis } from "ioredis";
import { createApp } from "../src/app";
import type { Mail, Mailer } from "../src/lib/mailer";

const ORIGIN = "http://localhost:3000";

/** The same server and roles as development, but always the separate test database, whatever .env says. */
const testDatabase = (url: string) => { const parsed = new URL(url); parsed.pathname = "/processpilot_test"; return parsed.href; };

/** A browser, as far as the API can tell: keeps cookies by path and sends Origin. */
export class Browser {
  readonly cookies = new Map<string, { value: string; path: string }>();
  organizationId: string | undefined;
  /** Every visitor has their own address, so limits by address apply as they would in use. */
  address = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;
  constructor(private readonly baseUrl: () => string) {}

  async send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const url = `/api/v1${path}`;
    const cookie = [...this.cookies].filter(([, c]) => url.startsWith(c.path)).map(([name, c]) => `${name}=${c.value}`).join("; ");
    const response = await fetch(this.baseUrl() + url, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": this.address, cookie, ...(this.organizationId ? { "x-organization-id": this.organizationId } : {}), ...headers },
    });
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split("; ");
      const name = pair!.slice(0, pair!.indexOf("=")), value = pair!.slice(pair!.indexOf("=") + 1);
      if (value) this.cookies.set(name, { value, path: attributes.find((a) => a.startsWith("Path="))?.slice(5) ?? "/" });
      else this.cookies.delete(name);
    }
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : undefined };
  }

  /** Signs up a new person with their own organization. */
  async signUp(name: string, extra: object = {}) {
    const email = `${name.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}@example.test`;
    const result = await this.send("POST", "/auth/register", { name, email, password: "correct horse battery", organizationName: `${name} Ltd`, ...extra });
    if (result.status !== 201) throw new Error(`sign-up failed: ${JSON.stringify(result.body)}`);
    const me = (await this.send("GET", "/auth/me")).body as CurrentUser;
    this.organizationId = me.organizations[0]!.id;
    return { email, password: "correct horse battery", userId: me.user.id, organizationId: this.organizationId };
  }
}

export function startApi(options: { mailer?: Mailer } = {}) {
  const env = { ...loadApiEnv(), NODE_ENV: "test" as const, APP_URL: ORIGIN, TRUST_PROXY_HOPS: 1 };
  const mails: Mail[] = [];
  const logs: string[] = [];
  const context = { db: undefined as unknown as Database, mails, logs, browser: () => new Browser(() => baseUrl), waitForMail };
  let baseUrl = "";
  let stop = async () => {};

  async function waitForMail(to: string, subject: RegExp): Promise<{ mail: Mail; token: string }> {
    for (let i = 0; i < 100; i++) {
      const mail = mails.findLast((m) => m.to === to && subject.test(m.subject));
      if (mail) return { mail, token: /#(\S+)/.exec(mail.text)![1]! };
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`no mail to ${to}`);
  }

  before(async () => {
    const redis = new Redis(new URL("/1", env.REDIS_URL).href);
    for (const key of await redis.keys("rate:*")) await redis.del(key);
    context.db = createDatabase({ tenantUrl: testDatabase(env.DATABASE_URL_TENANT), systemUrl: testDatabase(env.DATABASE_URL_SYSTEM) });
    const mailer = options.mailer ?? { configured: true, send: async (mail) => { mails.push(mail); } };
    const server = createApp({ env, db: context.db, redis, mailer, logger: createLogger("info", {}, (line) => logs.push(line)) }).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    stop = async () => { server.closeAllConnections(); server.close(); await context.db.close(); await redis.quit(); };
  });
  after(() => stop());
  return context;
}
