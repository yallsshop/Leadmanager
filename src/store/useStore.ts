import { create } from 'zustand';

interface AppState {
  sidebarOpen: boolean;
  selectedDealId: string | null;
  toggleSidebar: () => void;
  setSelectedDealId: (id: string | null) => void;
}

export const useStore = create<AppState>((set) => ({
  sidebarOpen: false,
  selectedDealId: null,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSelectedDealId: (id) => set({ selectedDealId: id }),
}));
