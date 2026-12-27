import type { Logger } from "@processpilot/config";
import type { Role } from "@processpilot/contracts";

declare global {
  namespace Express {
    interface Request {
      id: string;
      log: Logger;
      /** Set by access.signedIn. */
      userId?: string;
      /** Set by access.inOrganization. */
      tenant?: { organizationId: string; role: Role };
    }
  }
}
