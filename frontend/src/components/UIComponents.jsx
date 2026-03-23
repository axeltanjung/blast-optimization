export function QualityBadge({ grade, color }) {
  const colorMap = {
    green: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    yellow: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    orange: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    red: 'bg-red-500/20 text-red-400 border-red-500/30',
  };

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${colorMap[color] || colorMap.green}`}>
      {grade}
    </span>
  );
}

export function ParamInput({ label, value, onChange, min, max, step = 0.1, unit }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 mb-1.5">
        {label} {unit && <span className="text-gray-600">({unit})</span>}
      </label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        min={min}
        max={max}
        step={step}
        className="w-full bg-mine-darker border border-mine-border rounded-lg px-3 py-2 text-sm text-white focus:border-blast-500 focus:ring-1 focus:ring-blast-500 outline-none transition"
      />
    </div>
  );
}

export function SelectInput({ label, value, onChange, options }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 mb-1.5">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-mine-darker border border-mine-border rounded-lg px-3 py-2 text-sm text-white focus:border-blast-500 outline-none transition"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    </div>
  );
}

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="w-8 h-8 border-2 border-blast-500/30 border-t-blast-500 rounded-full animate-spin" />
    </div>
  );
}
