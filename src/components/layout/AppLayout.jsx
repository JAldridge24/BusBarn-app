import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import MobileNav from "./MobileNav";
import MobileUserMenu from "./MobileUserMenu";

export default function AppLayout() {
  return (
    <div className="min-h-screen bg-background">
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Mobile top header */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-12 bg-sidebar flex items-center justify-between px-4 z-30 border-b border-sidebar-border">
        <span className="text-white font-bold text-base tracking-tight">BusBarn</span>
        <MobileUserMenu />
      </header>

      <MobileNav />
      <main className="md:ml-64 min-h-screen">
        <div className="pt-16 pb-20 px-4 md:pt-0 md:pb-8 md:px-8 w-full">
          <Outlet />
        </div>
      </main>
    </div>
  );
}