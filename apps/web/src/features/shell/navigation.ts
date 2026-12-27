import { LayoutDashboard, type LucideIcon, Settings } from "lucide-react";

/** An item is added in the phase that builds its page, so nothing here leads nowhere. */
export const NAVIGATION: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/settings", label: "Settings", icon: Settings },
];
