export default function KPICard({ title, value, unit, subtitle, color = 'blue' }) {
  const colorMap = {
    blue: 'from-blast-600/20 to-blast-800/10 border-blast-700/30',
    green: 'from-emerald-600/20 to-emerald-800/10 border-emerald-700/30',
    yellow: 'from-amber-600/20 to-amber-800/10 border-amber-700/30',
    red: 'from-red-600/20 to-red-800/10 border-red-700/30',
    purple: 'from-purple-600/20 to-purple-800/10 border-purple-700/30',
  };

  const textColor = {
    blue: 'text-blast-400',
    green: 'text-emerald-400',
    yellow: 'text-amber-400',
    red: 'text-red-400',
    purple: 'text-purple-400',
  };

  return (
    <div className={`bg-gradient-to-br ${colorMap[color]} border rounded-xl p-5 shadow-lg`}>
      <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{title}</p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`text-2xl font-bold ${textColor[color]}`}>{value}</span>
        {unit && <span className="text-sm text-gray-500">{unit}</span>}
      </div>
      {subtitle && <p className="mt-1.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
  );
}
