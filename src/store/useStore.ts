import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const MY_EMAIL = 'tnicheols@collinsautogroup.com';

export type Brand = "ford" | "lincoln" | "nissan";
export type Condition = "new" | "used";

export interface DealerGoal {
  monthlyLeads: number;
  monthlySales: number;
}

interface AppState {
  sidebarOpen: boolean;
  selectedDealId: string | null;

  // Rep mode
  myDealsMode: boolean;

  // Global filters
  conditionFilter: Condition | null;   // null = all
  brandFilter: Brand[];                // [] = all

  // Goals
  goals: {
    personal: DealerGoal;
    ford: DealerGoal;
    lincoln: DealerGoal;
    nissan: DealerGoal;
  };

  // Actions
  toggleSidebar: () => void;
  setSelectedDealId: (id: string | null) => void;
  toggleMyDeals: () => void;
  setConditionFilter: (v: Condition | null) => void;
  toggleBrandFilter: (brand: Brand) => void;
  setGoal: (dealer: keyof AppState["goals"], field: keyof DealerGoal, value: number) => void;
}

export const useStore = create<AppState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      selectedDealId: null,
      myDealsMode: false,
      conditionFilter: null,
      brandFilter: [],
      goals: {
        personal: { monthlyLeads: 0, monthlySales: 0 },
        ford:     { monthlyLeads: 0, monthlySales: 0 },
        lincoln:  { monthlyLeads: 0, monthlySales: 0 },
        nissan:   { monthlyLeads: 0, monthlySales: 0 },
      },

      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSelectedDealId: (id) => set({ selectedDealId: id }),
      toggleMyDeals: () => set((s) => ({ myDealsMode: !s.myDealsMode })),

      setConditionFilter: (v) => set((s) => ({
        conditionFilter: s.conditionFilter === v ? null : v,
      })),

      toggleBrandFilter: (brand) => set((s) => ({
        brandFilter: s.brandFilter.includes(brand)
          ? s.brandFilter.filter((b) => b !== brand)
          : [...s.brandFilter, brand],
      })),

      setGoal: (dealer, field, value) => set((s) => ({
        goals: {
          ...s.goals,
          [dealer]: { ...s.goals[dealer], [field]: value },
        },
      })),
    }),
    {
      name: 'dealos-prefs',
      partialize: (s) => ({
        myDealsMode: s.myDealsMode,
        conditionFilter: s.conditionFilter,
        brandFilter: s.brandFilter,
        goals: s.goals,
      }),
    }
  )
);
