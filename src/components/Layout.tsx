import { Outlet, NavLink, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Menu, Bell, LayoutDashboard, Users, MessageSquare, Settings, User, Globe, ListTodo } from "lucide-react";
import { useStore } from "../store/useStore";
import type { Brand, Condition } from "../store/useStore";
import clsx from "clsx";

const MOBILE_TABS = [
  { to: "/",        label: "Dashboard", icon: LayoutDashboard, exact: true  },
  { to: "/deals",   label: "Leads",     icon: Users,           exact: false },
  { to: "/tasks",   label: "Tasks",     icon: ListTodo,        exact: false },
  { to: "/chats",   label: "Chat",      icon: MessageSquare,   exact: false },
  { to: "/settings",label: "Settings",  icon: Settings,        exact: false },
];

const CONDITIONS: { key: Condition; label: string }[] = [
  { key: "new",  label: "New"  },
  { key: "used", label: "Used" },
];

const BRANDS: { key: Brand; label: string; color: string; active: string }[] = [
  { key: "ford",    label: "Ford",    color: "border-blue-200  text-blue-700  hover:bg-blue-50",    active: "bg-blue-600  text-white border-blue-600"  },
  { key: "lincoln", label: "Lincoln", color: "border-slate-300 text-slate-600 hover:bg-slate-50",   active: "bg-slate-700 text-white border-slate-700" },
  { key: "nissan",  label: "Nissan",  color: "border-rose-200  text-rose-700  hover:bg-rose-50",    active: "bg-rose-600  text-white border-rose-600"  },
];

export function Layout() {
  const {
    toggleSidebar,
    myDealsMode, toggleMyDeals,
    conditionFilter, setConditionFilter,
    brandFilter, toggleBrandFilter,
  } = useStore();
  const location = useLocation();

  const hasFilters = conditionFilter !== null || brandFilter.length > 0;

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-900">
      {/* Desktop sidebar */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 z-10 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleSidebar}
              className="p-2 -ml-1 text-slate-500 hover:bg-slate-100 rounded-lg hidden md:flex"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-base font-bold tracking-tight text-slate-900 md:hidden">
              Deal<span className="text-indigo-500">OS</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* My Deals toggle */}
            <button
              onClick={toggleMyDeals}
              className={clsx(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
                myDealsMode
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-white text-slate-500 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
              )}
            >
              {myDealsMode ? <User className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
              {myDealsMode ? "My Deals" : "All Deals"}
            </button>

            <button className="p-2 text-slate-400 hover:text-slate-600 relative">
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
              <Bell className="w-5 h-5" />
            </button>
            <div className="h-8 w-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-sm">
              T
            </div>
          </div>
        </header>

        {/* Global Filter Bar */}
        <div className="bg-white border-b border-slate-100 px-4 py-2 flex items-center gap-2 flex-wrap shrink-0">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">Filter</span>

          {/* Condition toggles */}
          <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            {CONDITIONS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setConditionFilter(key)}
                className={clsx(
                  "px-2.5 py-1 rounded-md text-xs font-semibold transition-all",
                  conditionFilter === key
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                    : "text-slate-400 hover:text-slate-700"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div className="h-5 w-px bg-slate-200" />

          {/* Brand toggles */}
          {BRANDS.map(({ key, label, color, active }) => (
            <button
              key={key}
              onClick={() => toggleBrandFilter(key)}
              className={clsx(
                "px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all",
                brandFilter.includes(key) ? active : color
              )}
            >
              {label}
            </button>
          ))}

          {/* Clear */}
          {hasFilters && (
            <>
              <div className="h-5 w-px bg-slate-200" />
              <button
                onClick={() => { setConditionFilter(null); brandFilter.forEach((b) => toggleBrandFilter(b)); }}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
              >
                Clear
              </button>
            </>
          )}
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-auto bg-slate-50/50 pb-16 md:pb-0">
          <Outlet />
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50 flex">
          {MOBILE_TABS.map(({ to, label, icon: Icon, exact }) => {
            const active = exact ? location.pathname === to : location.pathname.startsWith(to);
            return (
              <NavLink
                key={to}
                to={to}
                className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5"
              >
                <Icon className={clsx("w-5 h-5", active ? "text-indigo-600" : "text-slate-400")} />
                <span className={clsx("text-[10px] font-medium", active ? "text-indigo-600" : "text-slate-400")}>
                  {label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
