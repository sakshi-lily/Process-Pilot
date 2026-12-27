import { Bell, Bot, Clock, Database, Flag, Globe, type LucideIcon, Mail, Split, UserCheck, Zap } from "lucide-react";

/** The ten kinds of step, named and described as users see them. The builder will read the same list. */
export const STEP_TYPES = {
  TRIGGER: { label: "Trigger", icon: Zap, does: "Starts the workflow: a form, a schedule, a webhook or a click." },
  CONDITION: { label: "Condition", icon: Split, does: "Takes one path or another, depending on the data." },
  EMAIL: { label: "Email", icon: Mail, does: "Writes to a customer or a colleague." },
  DATABASE: { label: "Database", icon: Database, does: "Saves a record, finds one or updates it." },
  HTTP_REQUEST: { label: "HTTP request", icon: Globe, does: "Calls any service that has an API." },
  AI_AGENT: { label: "AI agent", icon: Bot, does: "Reads, writes or decides, with only the tools you allow." },
  APPROVAL: { label: "Approval", icon: UserCheck, does: "Stops until a named person says yes or no." },
  DELAY: { label: "Delay", icon: Clock, does: "Waits for minutes, days or until a date." },
  NOTIFICATION: { label: "Notification", icon: Bell, does: "Tells your team inside ProcessPilot." },
  END: { label: "End", icon: Flag, does: "Finishes and records the result." },
} as const satisfies Record<string, { label: string; icon: LucideIcon; does: string }>;
export type StepType = keyof typeof STEP_TYPES;
