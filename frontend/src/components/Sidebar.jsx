import { NavLink } from 'react-router-dom';
import { BarChart3, Crosshair, Settings2, SlidersHorizontal } from 'lucide-react';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/design', label: 'Blast Design', icon: Crosshair },
  { to: '/optimization', label: 'Optimization', icon: Settings2 },
  { to: '/simulation', label: 'Simulation', icon: SlidersHorizontal },
];

export default function Sidebar() {
  return (
    <aside className="w-64 bg-mine-dark border-r border-mine-border flex flex-col shrink-0">
      <div className="p-5 border-b border-mine-border">
        <h1 className="text-lg font-bold text-white tracking-tight">Blast Intelligence</h1>
        <p className="text-xs text-gray-500 mt-1">Fragmentation Optimization System</p>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-blast-600/20 text-blast-400'
                  : 'text-gray-400 hover:text-white hover:bg-mine-card'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-mine-border">
        <p className="text-xs text-gray-600">v1.0.0 &middot; ML-Powered</p>
      </div>
    </aside>
  );
}
