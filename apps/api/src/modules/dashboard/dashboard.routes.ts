import { dashboardQuery } from "@processpilot/contracts";
import type { Database } from "@processpilot/db";
import { Router } from "express";
import { parse } from "../../lib/validate";
import type { Access } from "../../middleware/access";
import { getDashboard } from "./dashboard.service";

export function dashboardRoutes({ db, access }: { db: Database; access: Access }) {
  const router = Router();
  router.get("/", access.inOrganization("workflow.read"), async (req, res) => {
    const { days } = parse(dashboardQuery, req.query);
    res.json(await getDashboard(db, req.tenant!.organizationId, days));
  });
  return router;
}
