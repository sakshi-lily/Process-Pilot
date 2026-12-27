import { type OrganizationDetails, updateOrganizationInput } from "@processpilot/contracts";
import type { Database } from "@processpilot/db";
import { Router } from "express";
import { parse } from "../../lib/validate";
import type { Access } from "../../middleware/access";

const DETAILS = { id: true, name: true, timezone: true } as const;

export function organizationRoutes({ db, access }: { db: Database; access: Access }) {
  const router = Router();

  router.get("/", access.inOrganization("organization.read"), async (req, res) => {
    const { organizationId } = req.tenant!;
    const organization: OrganizationDetails = await db.tenant(organizationId, (tx) => tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: DETAILS }));
    res.json(organization);
  });

  router.patch("/", access.inOrganization("organization.update"), async (req, res) => {
    const { organizationId } = req.tenant!;
    const changes = parse(updateOrganizationInput, req.body);
    const organization: OrganizationDetails = await db.tenant(organizationId, async (tx) => {
      const updated = await tx.organization.update({ where: { id: organizationId }, data: changes, select: DETAILS });
      await tx.auditLog.create({
        data: { organizationId, actorId: req.userId!, action: "organization.updated", targetType: "organization", targetId: organizationId, metadata: changes, ipAddress: req.ip },
        select: { id: true },
      });
      return updated;
    });
    res.json(organization);
  });

  return router;
}
