import { z } from "zod";
import { organizationName, timeZone } from "./auth";

export const updateOrganizationInput = z.object({ name: organizationName, timezone: timeZone }).partial()
  .refine((value) => Object.keys(value).length > 0, "Nothing to change.");

export interface OrganizationDetails { id: string; name: string; timezone: string }
