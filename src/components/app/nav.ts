import { BarChart3, Cpu, History, LayoutDashboard, ScanSearch, Settings } from "lucide-react";

export const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/analyze", label: "Review Analysis", icon: ScanSearch },
  { to: "/models", label: "Model Performance", icon: Cpu },
  { to: "/history", label: "Review History", icon: History },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;
