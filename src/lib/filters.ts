import type { Brand, Condition } from "../store/useStore";

const SOLD_STATUSES   = new Set(["sold", "closed_won"]);
const FUTURE_STATUSES = new Set(["future"]);

export function isSold(status: string | undefined): boolean {
  return SOLD_STATUSES.has((status ?? "").toLowerCase());
}

export function isFuture(status: string | undefined): boolean {
  return FUTURE_STATUSES.has((status ?? "").toLowerCase());
}

export function isActive(status: string | undefined): boolean {
  return !isSold(status) && !isFuture(status);
}

export function applyGlobalFilters(
  deals: any[],
  conditionFilter: Condition | null,
  brandFilter: Brand[]
): any[] {
  return deals.filter((d) => {
    if (conditionFilter) {
      const cond = (d.vehicleCondition ?? "").toLowerCase();
      if (!cond.includes(conditionFilter)) return false;
    }
    if (brandFilter.length > 0) {
      const dealer = (d.dealership ?? "").toLowerCase();
      const make   = (d.vehicleMake ?? "").toLowerCase();
      if (!brandFilter.some((b) => dealer.includes(b) || make.includes(b))) return false;
    }
    return true;
  });
}
