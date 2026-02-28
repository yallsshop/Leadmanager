import { NavLink } from "react-router-dom";
import { CarFront, LayoutDashboard, Settings, Users, MessageSquare, X, ListTodo } from "lucide-react";
import { useStore, MY_EMAIL } from "../store/useStore";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import clsx from "clsx";

export function Sidebar() {
  const { sidebarOpen, toggleSidebar } = useStore();
  const pendingCount = useQuery(api.tasks.countPending, { repEmail: MY_EMAIL }) ?? 0;

  return (
    <>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 md:hidden transition-opacity"
          onClick={toggleSidebar}
        />
      )}

      {/* Sidebar */}
      <aside className={clsx(
        "fixed md:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-900 text-white p-4 flex flex-col items-start border-r border-slate-800 transition-transform duration-300 ease-in-out",
        sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="flex items-center justify-between w-full mb-10 pl-2">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-500 p-2 rounded-lg">
              <CarFront className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Deal<span className="text-indigo-400">OS</span></h1>
          </div>
          <button onClick={toggleSidebar} className="md:hidden text-slate-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 space-y-2 w-full">
          <NavLink 
            to="/" 
            className={({ isActive }) => clsx(
              "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors font-medium",
              isActive ? "bg-indigo-500/10 text-indigo-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
            onClick={() => { if (window.innerWidth < 768) toggleSidebar(); }}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>Dashboard</span>
          </NavLink>
          
          <NavLink 
            to="/deals" 
            className={({ isActive }) => clsx(
              "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors font-medium",
              isActive ? "bg-indigo-500/10 text-indigo-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
            onClick={() => { if (window.innerWidth < 768) toggleSidebar(); }}
          >
            <Users className="w-5 h-5" />
            <span>All Leads</span>
          </NavLink>

          <NavLink
            to="/tasks"
            className={({ isActive }) => clsx(
              "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors font-medium",
              isActive ? "bg-indigo-500/10 text-indigo-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
            onClick={() => { if (window.innerWidth < 768) toggleSidebar(); }}
          >
            <ListTodo className="w-5 h-5" />
            <span className="flex-1">My Tasks</span>
            {pendingCount > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                {pendingCount}
              </span>
            )}
          </NavLink>

          <NavLink
            to="/chats"
            className={({ isActive }) => clsx(
              "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors font-medium",
              isActive ? "bg-indigo-500/10 text-indigo-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
            onClick={() => { if (window.innerWidth < 768) toggleSidebar(); }}
          >
            <MessageSquare className="w-5 h-5" />
            <span>Active Chats</span>
          </NavLink>
        </nav>

        <div className="mt-auto w-full pt-4 border-t border-slate-800">
          <NavLink
            to="/settings"
            className={({ isActive }) => clsx(
              "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors font-medium w-full",
              isActive ? "bg-indigo-500/10 text-indigo-400" : "text-slate-400 hover:bg-slate-800 hover:text-white"
            )}
            onClick={() => { if (window.innerWidth < 768) toggleSidebar(); }}
          >
            <Settings className="w-5 h-5" />
            <span>Settings</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
}
