import { useState, useCallback, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, ReferenceLine,
} from 'recharts';
import KPICard from '../components/KPICard';
import { SelectInput, QualityBadge, LoadingSpinner } from '../components/UIComponents';
import { API_BASE } from '../App';

const EXPLOSIVE_TYPES = ['ANFO', 'Emulsion', 'Watergel', 'DynamiteBlend', 'HeavyANFO'];

const SLIDERS = [
  { key: 'burden', label: 'Burden', min: 2.5, max: 6.0, step: 0.1, unit: 'm' },
  { key: 'spacing', label: 'Spacing', min: 3.0, max: 7.5, step: 0.1, unit: 'm' },
  { key: 'powder_factor', label: 'Powder Factor', min: 0.3, max: 1.8, step: 0.05, unit: 'kg/m³' },
  { key: 'rock_hardness', label: 'Rock Hardness', min: 30, max: 200, step: 5, unit: 'MPa' },
  { key: 'bench_height', label: 'Bench Height', min: 8.0, max: 18.0, step: 0.5, unit: 'm' },
  { key: 'hole_diameter', label: 'Hole Diameter', min: 89, max: 311, step: 1, unit: 'mm' },
  { key: 'rock_density', label: 'Rock Density', min: 2.2, max: 3.2, step: 0.05, unit: 't/m³' },
];

export default function Simulation() {
  const [params, setParams] = useState({
    burden: 4.0,
    spacing: 5.0,
    bench_height: 12.0,
    hole_diameter: 165.0,
    explosive_type: 'Emulsion',
    powder_factor: 0.8,
    rock_hardness: 100.0,
    rock_density: 2.7,
    drilling_accuracy: 0.9,
  });
  const [simResult, setSimResult] = useState(null);
  const [sensitivity, setSensitivity] = useState(null);
  const [loading, setLoading] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState(true);

  const simulate = useCallback(async (p) => {
    setLoading(true);
    try {
      const [simRes, sensRes] = await Promise.all([
        fetch(`${API_BASE}/simulate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p || params),
        }).then((r) => r.json()),
        fetch(`${API_BASE}/sensitivity`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(p || params),
        }).then((r) => r.json()),
      ]);
      setSimResult(simRes);
      setSensitivity(sensRes);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [params]);

  useEffect(() => {
    simulate(params);
  }, []);

  const handleSlider = (key, val) => {
    const newParams = { ...params, [key]: val };
    setParams(newParams);
    if (autoUpdate) {
      simulate(newParams);
    }
  };

  const curveData = simResult?.fragmentation_curve
    ? simResult.fragmentation_curve.sizes_mm.map((s, i) => ({
        size: s,
        passing: simResult.fragmentation_curve.cumulative_passing_pct[i],
      }))
    : [];

  const rankingColors = ['#10b981', '#0c8de9', '#8b5cf6', '#f59e0b', '#ef4444', '#64748b'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Simulation</h2>
          <p className="text-sm text-gray-500 mt-1">Interactively explore parameter effects</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={autoUpdate}
              onChange={(e) => setAutoUpdate(e.target.checked)}
              className="accent-blast-500"
            />
            Auto-update
          </label>
          {!autoUpdate && (
            <button onClick={() => simulate(params)} className="bg-blast-600 hover:bg-blast-700 text-white text-sm px-4 py-1.5 rounded-lg">
              Update
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-mine-card border border-mine-border rounded-xl p-5 space-y-3 max-h-[80vh] overflow-y-auto">
          <h3 className="text-sm font-semibold text-gray-300">Parameters</h3>

          <SelectInput label="Explosive Type" value={params.explosive_type} onChange={(v) => handleSlider('explosive_type', v)} options={EXPLOSIVE_TYPES} />

          {SLIDERS.map(({ key, label, min, max, step, unit }) => (
            <div key={key}>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs text-gray-400">{label}</label>
                <span className="text-xs font-mono text-blast-400">
                  {typeof params[key] === 'number' ? params[key].toFixed(key === 'hole_diameter' ? 0 : key === 'rock_hardness' ? 0 : 2) : params[key]} {unit}
                </span>
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={params[key]}
                onChange={(e) => handleSlider(key, parseFloat(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-gray-600">
                <span>{min}</span>
                <span>{max}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading && !simResult && <LoadingSpinner />}

          {simResult && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard title="P80" value={simResult.predicted_p80} unit="mm" color={simResult.predicted_p80 <= 200 ? 'green' : simResult.predicted_p80 <= 300 ? 'yellow' : 'red'} />
                <KPICard title="P50" value={simResult.predicted_p50} unit="mm" color="blue" />
                <KPICard title="Quality" value={simResult.quality.overall_score} unit="/100" color={simResult.quality.overall_score >= 70 ? 'green' : 'yellow'} />
                <KPICard title="Fines" value={(simResult.fines_ratio * 100).toFixed(1)} unit="%" color={simResult.fines_ratio > 0.3 ? 'red' : 'green'} />
              </div>

              <div className="flex gap-2">
                <QualityBadge grade={simResult.quality.fragmentation_grade} color={simResult.quality.fragmentation_color} />
                <QualityBadge grade={simResult.quality.fines_grade} color={simResult.quality.fines_color} />
              </div>

              <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-300 mb-3">Fragmentation Curve</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={curveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
                    <XAxis dataKey="size" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Size (mm)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
                    <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} domain={[0, 100]} />
                    <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
                    <ReferenceLine y={80} stroke="#f59e0b" strokeDasharray="5 5" />
                    <ReferenceLine y={50} stroke="#8b5cf6" strokeDasharray="5 5" />
                    <Line type="monotone" dataKey="passing" stroke="#0c8de9" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {sensitivity && (
                <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-gray-300 mb-3">Sensitivity Analysis</h3>
                  <p className="text-xs text-gray-500 mb-3">P80 range when each parameter varies across its full range</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={sensitivity.sensitivity_ranking} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
                      <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'P80 Range (mm)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
                      <YAxis type="category" dataKey="parameter" tick={{ fill: '#9ca3af', fontSize: 11 }} width={120} />
                      <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
                      <Bar dataKey="p80_range" name="P80 Range" radius={[0, 4, 4, 0]}>
                        {sensitivity.sensitivity_ranking.map((_, i) => (
                          <Cell key={i} fill={rankingColors[i % rankingColors.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-300 mb-3">Downstream Impact</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-mine-darker rounded-lg p-3">
                    <p className="text-xs text-gray-500">Crushing Energy</p>
                    <p className={`text-lg font-bold ${simResult.downstream_impact.crushing_energy_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {simResult.downstream_impact.crushing_energy_change_pct > 0 ? '-' : '+'}{Math.abs(simResult.downstream_impact.crushing_energy_change_pct)}%
                    </p>
                  </div>
                  <div className="bg-mine-darker rounded-lg p-3">
                    <p className="text-xs text-gray-500">Grinding Energy</p>
                    <p className={`text-lg font-bold ${simResult.downstream_impact.grinding_energy_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {simResult.downstream_impact.grinding_energy_change_pct > 0 ? '-' : '+'}{Math.abs(simResult.downstream_impact.grinding_energy_change_pct)}%
                    </p>
                  </div>
                  <div className="bg-mine-darker rounded-lg p-3">
                    <p className="text-xs text-gray-500">Throughput</p>
                    <p className={`text-lg font-bold ${simResult.downstream_impact.throughput_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {simResult.downstream_impact.throughput_change_pct > 0 ? '+' : ''}{simResult.downstream_impact.throughput_change_pct}%
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
