// Plan definitions: limits and feature flags driving billing + enforcement.

export type PlanId = "FREE" | "PRO";

export interface Plan {
  id: PlanId;
  name: string;
  priceMonthly: number;
  maxProjects: number;
  maxMonitors: number;
  /** Smallest allowed check interval (seconds). */
  minIntervalSeconds: number;
  /** Email alerts on incidents. */
  alerts: boolean;
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  FREE: {
    id: "FREE",
    name: "Free",
    priceMonthly: 0,
    maxProjects: 1,
    maxMonitors: 5,
    minIntervalSeconds: 300,
    alerts: false,
    features: [
      "1 status page",
      "5 monitors",
      "5-minute checks",
      "90-day uptime history",
      "Public status page",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    priceMonthly: 19,
    maxProjects: 10,
    maxMonitors: 100,
    minIntervalSeconds: 60,
    alerts: true,
    features: [
      "10 status pages",
      "100 monitors",
      "1-minute checks",
      "Email alerts",
      "Incident management",
      "Custom branding",
      "Priority support",
    ],
  },
};

export function getPlan(planId: string | null | undefined): Plan {
  return planId === "PRO" ? PLANS.PRO : PLANS.FREE;
}

export const INTERVAL_OPTIONS = [
  { seconds: 60, label: "1 minute" },
  { seconds: 300, label: "5 minutes" },
  { seconds: 900, label: "15 minutes" },
  { seconds: 1800, label: "30 minutes" },
  { seconds: 3600, label: "1 hour" },
];
