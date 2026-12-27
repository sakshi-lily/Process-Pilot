import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/client";

export { Prisma };
export type Tx = Prisma.TransactionClient;

export interface Database {
  /** Runs `work` as the restricted role with one organization's rows visible. Use this for everything a signed-in person does. */
  tenant<T>(organizationId: string, work: (tx: Tx) => Promise<T>): Promise<T>;
  /** Sees every organization. Only for the modules listed in test/architecture.test.ts. */
  system: PrismaClient;
  close(): Promise<void>;
}

export function createDatabase(urls: { tenantUrl: string; systemUrl: string }): Database {
  const client = (connectionString: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const tenantClient = client(urls.tenantUrl);
  const system = client(urls.systemUrl);
  return {
    tenant: (organizationId, work) => tenantClient.$transaction(async (tx) => {
      // Local to this transaction, so a pooled connection cannot carry it into another request.
      await tx.$queryRaw`SELECT set_config('app.org_id', ${organizationId}, true)`;
      return work(tx);
    }),
    system,
    close: async () => { await Promise.all([tenantClient.$disconnect(), system.$disconnect()]); },
  };
}

export const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
