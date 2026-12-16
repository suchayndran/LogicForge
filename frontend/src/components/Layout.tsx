import { NavLink, Outlet } from "react-router-dom";
import { NAV_ITEMS } from "../nav";

export default function Layout() {
  return (
    <div className="min-h-screen md:flex">
      <nav
        aria-label="Main"
        className="border-b border-ink-700 bg-ink-900 md:w-60 md:shrink-0 md:border-b-0 md:border-r"
      >
        <div className="px-5 py-4 text-lg font-semibold tracking-tight text-signal">LogicForge</div>
        <ul className="flex gap-1 overflow-x-auto px-2 pb-2 md:block md:space-y-0.5 md:pb-4">
          {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
            <li key={path} className="shrink-0">
              <NavLink
                to={path}
                end={path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded px-3 py-2 text-sm ${
                    isActive ? "bg-ink-700 text-white" : "text-ink-300 hover:bg-ink-800"
                  }`
                }
              >
                <Icon size={16} aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="flex-1 p-6 md:p-10">
        <Outlet />
      </main>
    </div>
  );
}
