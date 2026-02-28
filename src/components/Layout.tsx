import { Outlet, NavLink, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Menu, Bell, LayoutDashboard, Users, Flame, MessageSquare } from "lucide-react";
import { useStore } from "../store/useStore";
import clsx from "clsx";

const MOBILE_TABS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/deals", label: "Leads", icon: Users, exact: false },
  { to: "/pipeline", label: "Pipeline", icon: Flame, exact: false },
  { to: "/chats", label: "Chat", icon: MessageSquare, exact: false },
];

export function Layout() {
  const { toggleSidebar } = useStore();
  const location = useLocation();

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
            <button className="p-2 text-slate-400 hover:text-slate-600 relative">
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
              <Bell className="w-5 h-5" />
            </button>
            <div className="h-8 w-8 rounded-full bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-sm">
              T
            </div>
          </div>
        </header>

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
