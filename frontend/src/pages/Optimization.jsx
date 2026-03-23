import { useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import KPICard from '../components/KPICard';
import { ParamInput, SelectInput, LoadingSpinner } from '../components/UIComponents';
import { API_BASE } from '../App';

const EXPLOSIVE_TYPES = ['ANFO', 'Emulsion', 'Watergel', 'DynamiteBlend', 'HeavyANFO'];

export default function Optimization() {
  const [config, setConfig] = useState({
    target_p80: 150.0,
    rock_hardness: 100.0,
    rock_density: 2.7,
    bench_height: 12.0,
    hole_diameter: 165.0,
    explosive_type: 'Emulsion',
    drilling_accuracy: 0.9,
    optimize_for: 'fragmentation',
    cost_weight: 0.3,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (key, val) => setConfig((c) => ({ ...c, [key]: val }));

  const optimize = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/optimize_blast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setResult(await res.json());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const altColors = ['#10b981', '#0c8de9', '#8b5cf6', '#f59e0b', '#ef4444'];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Optimization</h2>
        <p className="text-sm text-gray-500 mt-1">Find optimal blast design for target fragmentation</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-mine-card border border-mine-border rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-300">Optimization Settings</h3>

          <ParamInput label="Target P80" value={config.target_p80} onChange={(v) => update('target_p80', v)} min={40} max={500} step={10} unit="mm" />

          <div className="border-t border-mine-border pt-3">
            <p className="text-xs text-gray-500 mb-2">Site Conditions</p>
            <div className="grid grid-cols-2 gap-3">
              <ParamInput label="Rock Hardness" value={config.rock_hardness} onChange={(v) => update('rock_hardness', v)} min={30} max={200} step={5} unit="MPa" />
              <ParamInput label="Rock Density" value={config.rock_density} onChange={(v) => update('rock_density', v)} min={2.2} max={3.2} step={0.05} unit="t/m³" />
              <ParamInput label="Bench Height" value={config.bench_height} onChange={(v) => update('bench_height', v)} min={8} max={18} step={0.5} unit="m" />
              <ParamInput label="Hole Diameter" value={config.hole_diameter} onChange={(v) => update('hole_diameter', v)} min={89} max={311} step={1} unit="mm" />
            </div>
          </div>

          <SelectInput label="Explosive Type" value={config.explosive_type} onChange={(v) => update('explosive_type', v)} options={EXPLOSIVE_TYPES} />

          <div className="border-t border-mine-border pt-3">
            <p className="text-xs text-gray-500 mb-2">Optimization Mode</p>
            <div className="flex gap-2">
              {['fragmentation', 'cost', 'multi'].map((mode) => (
                <button
                  key={mode}
                  onClick={() => update('optimize_for', mode)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    config.optimize_for === mode
                      ? 'bg-blast-600 text-white'
                      : 'bg-mine-darker text-gray-400 hover:text-white'
                  }`}
                >
                  {mode === 'fragmentation' ? 'Frag' : mode === 'cost' ? 'Cost' : 'Multi'}
                </button>
              ))}
            </div>
          </div>

          {config.optimize_for !== 'fragmentation' && (
            <div>
              <label className="text-xs text-gray-400">Cost Weight: {config.cost_weight}</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={config.cost_weight}
                onChange={(e) => update('cost_weight', parseFloat(e.target.value))}
                className="w-full mt-1"
              />
              <div className="flex justify-between text-xs text-gray-600">
                <span>Fragmentation</span>
                <span>Cost</span>
              </div>
            </div>
          )}

          <button
            onClick={optimize}
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition-colors"
          >
            {loading ? 'Optimizing...' : 'Run Optimization'}
          </button>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading && <LoadingSpinner />}

          {result && !loading && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard title="Predicted P80" value={result.predicted_p80} unit="mm" color={Math.abs(result.deviation_mm) < 15 ? 'green' : 'yellow'} subtitle={`Target: ${result.target_p80} mm`} />
                <KPICard title="Deviation" value={result.deviation_mm} unit="mm" color={result.deviation_mm < 10 ? 'green' : 'yellow'} />
                <KPICard title="Cost" value={result.cost_per_1000m3} unit="$/1000m³" color="purple" />
                <KPICard title="Converged" value={result.optimization_converged ? 'Yes' : 'No'} color={result.optimization_converged ? 'green' : 'red'} />
              </div>

              <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-300 mb-4">Recommended Blast Design</h3>
                <div className="grid grid-cols-3 gap-6 text-center">
                  <div className="bg-mine-darker rounded-lg p-4">
                    <p className="text-xs text-gray-500">Burden</p>
                    <p className="text-2xl font-bold text-blast-400">{result.recommended.burden}</p>
                    <p className="text-xs text-gray-500">meters</p>
                  </div>
                  <div className="bg-mine-darker rounded-lg p-4">
                    <p className="text-xs text-gray-500">Spacing</p>
                    <p className="text-2xl font-bold text-blast-400">{result.recommended.spacing}</p>
                    <p className="text-xs text-gray-500">meters</p>
                  </div>
                  <div className="bg-mine-darker rounded-lg p-4">
                    <p className="text-xs text-gray-500">Powder Factor</p>
                    <p className="text-2xl font-bold text-blast-400">{result.recommended.powder_factor}</p>
                    <p className="text-xs text-gray-500">kg/m³</p>
                  </div>
                </div>
              </div>

              {result.alternatives && result.alternatives.length > 0 && (
                <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                  <h3 className="text-sm font-semibold text-gray-300 mb-4">Cost vs Fragmentation Trade-offs</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={result.alternatives}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
                      <XAxis dataKey="explosive_type" tick={{ fill: '#9ca3af', fontSize: 11 }} />
                      <YAxis yAxisId="cost" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Cost ($/1000m³)', angle: -90, position: 'insideLeft', fill: '#6b7280' }} />
                      <YAxis yAxisId="p80" orientation="right" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'P80 (mm)', angle: 90, position: 'insideRight', fill: '#6b7280' }} />
                      <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
                      <Bar yAxisId="cost" dataKey="cost_per_1000m3" name="Cost" radius={[4, 4, 0, 0]}>
                        {result.alternatives.map((_, i) => (
                          <Cell key={i} fill={altColors[i % altColors.length]} />
                        ))}
                      </Bar>
                      <Bar yAxisId="p80" dataKey="predicted_p80" name="P80" fill="#64748b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-gray-500 border-b border-mine-border">
                          <th className="py-2 text-left">Explosive</th>
                          <th className="py-2 text-right">Burden (m)</th>
                          <th className="py-2 text-right">Spacing (m)</th>
                          <th className="py-2 text-right">PF (kg/m³)</th>
                          <th className="py-2 text-right">P80 (mm)</th>
                          <th className="py-2 text-right">Cost ($/1000m³)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.alternatives.map((alt, i) => (
                          <tr key={i} className="border-b border-mine-border/50 hover:bg-mine-darker/50">
                            <td className="py-2 font-medium text-gray-300">{alt.explosive_type}</td>
                            <td className="py-2 text-right text-gray-400">{alt.burden}</td>
                            <td className="py-2 text-right text-gray-400">{alt.spacing}</td>
                            <td className="py-2 text-right text-gray-400">{alt.powder_factor}</td>
                            <td className="py-2 text-right text-gray-400">{alt.predicted_p80}</td>
                            <td className="py-2 text-right text-gray-400">${alt.cost_per_1000m3}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
