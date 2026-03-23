import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import KPICard from '../components/KPICard';
import { ParamInput, SelectInput, QualityBadge, LoadingSpinner } from '../components/UIComponents';
import { API_BASE } from '../App';

const EXPLOSIVE_TYPES = ['ANFO', 'Emulsion', 'Watergel', 'DynamiteBlend', 'HeavyANFO'];

const DEFAULT_PARAMS = {
  burden: 4.0,
  spacing: 5.0,
  bench_height: 12.0,
  hole_diameter: 165.0,
  explosive_type: 'Emulsion',
  powder_factor: 0.8,
  rock_hardness: 100.0,
  rock_density: 2.7,
  drilling_accuracy: 0.9,
};

export default function BlastDesign() {
  const [params, setParams] = useState({ ...DEFAULT_PARAMS });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const update = (key, val) => setParams((p) => ({ ...p, [key]: val }));

  const predict = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      setResult(await res.json());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const curveData = result?.fragmentation_curve
    ? result.fragmentation_curve.sizes_mm.map((s, i) => ({
        size: s,
        passing: result.fragmentation_curve.cumulative_passing_pct[i],
      }))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Blast Design</h2>
        <p className="text-sm text-gray-500 mt-1">Configure parameters and predict fragmentation</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-mine-card border border-mine-border rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-300">Blast Parameters</h3>

          <div className="grid grid-cols-2 gap-3">
            <ParamInput label="Burden" value={params.burden} onChange={(v) => update('burden', v)} min={2.5} max={6.0} step={0.1} unit="m" />
            <ParamInput label="Spacing" value={params.spacing} onChange={(v) => update('spacing', v)} min={3.0} max={7.5} step={0.1} unit="m" />
            <ParamInput label="Bench Height" value={params.bench_height} onChange={(v) => update('bench_height', v)} min={8.0} max={18.0} step={0.5} unit="m" />
            <ParamInput label="Hole Diameter" value={params.hole_diameter} onChange={(v) => update('hole_diameter', v)} min={89} max={311} step={1} unit="mm" />
            <ParamInput label="Powder Factor" value={params.powder_factor} onChange={(v) => update('powder_factor', v)} min={0.3} max={1.8} step={0.05} unit="kg/m³" />
            <ParamInput label="Rock Hardness" value={params.rock_hardness} onChange={(v) => update('rock_hardness', v)} min={30} max={200} step={5} unit="MPa" />
            <ParamInput label="Rock Density" value={params.rock_density} onChange={(v) => update('rock_density', v)} min={2.2} max={3.2} step={0.05} unit="t/m³" />
            <ParamInput label="Drill Accuracy" value={params.drilling_accuracy} onChange={(v) => update('drilling_accuracy', v)} min={0.7} max={1.0} step={0.01} />
          </div>

          <SelectInput label="Explosive Type" value={params.explosive_type} onChange={(v) => update('explosive_type', v)} options={EXPLOSIVE_TYPES} />

          <button
            onClick={predict}
            disabled={loading}
            className="w-full bg-blast-600 hover:bg-blast-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg transition-colors"
          >
            {loading ? 'Predicting...' : 'Predict Fragmentation'}
          </button>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading && <LoadingSpinner />}

          {result && !loading && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <KPICard title="Predicted P80" value={result.predicted_p80} unit="mm" color={result.predicted_p80 <= 200 ? 'green' : result.predicted_p80 <= 300 ? 'yellow' : 'red'} />
                <KPICard title="Predicted P50" value={result.predicted_p50} unit="mm" color="blue" />
                <KPICard title="Fines Ratio" value={(result.fines_ratio * 100).toFixed(1)} unit="%" color={result.fines_ratio > 0.3 ? 'red' : 'green'} />
                <KPICard title="Quality Score" value={result.quality.overall_score} unit="/100" color={result.quality.overall_score >= 70 ? 'green' : result.quality.overall_score >= 40 ? 'yellow' : 'red'} />
              </div>

              <div className="flex gap-2">
                <QualityBadge grade={result.quality.fragmentation_grade} color={result.quality.fragmentation_color} />
                <QualityBadge grade={result.quality.fines_grade} color={result.quality.fines_color} />
              </div>

              <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-300 mb-3">Fragmentation Curve (Rosin-Rammler)</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={curveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
                    <XAxis dataKey="size" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Size (mm)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
                    <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Cumulative Passing %', angle: -90, position: 'insideLeft', fill: '#6b7280' }} domain={[0, 100]} />
                    <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
                    <ReferenceLine y={80} stroke="#f59e0b" strokeDasharray="5 5" label={{ value: 'P80', fill: '#f59e0b', fontSize: 11 }} />
                    <ReferenceLine y={50} stroke="#8b5cf6" strokeDasharray="5 5" label={{ value: 'P50', fill: '#8b5cf6', fontSize: 11 }} />
                    <Line type="monotone" dataKey="passing" stroke="#0c8de9" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
                <p className="text-xs text-gray-500 mt-2">
                  Uniformity Index: {result.fragmentation_curve.uniformity_index} &middot; Characteristic Size: {result.fragmentation_curve.characteristic_size} mm
                </p>
              </div>

              <div className="bg-mine-card border border-mine-border rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-300 mb-3">Downstream Impact</h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-gray-500">Crushing Energy</p>
                    <p className={`text-lg font-bold ${result.downstream_impact.crushing_energy_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {result.downstream_impact.crushing_energy_change_pct > 0 ? '-' : '+'}{Math.abs(result.downstream_impact.crushing_energy_change_pct)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Grinding Energy</p>
                    <p className={`text-lg font-bold ${result.downstream_impact.grinding_energy_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {result.downstream_impact.grinding_energy_change_pct > 0 ? '-' : '+'}{Math.abs(result.downstream_impact.grinding_energy_change_pct)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Throughput</p>
                    <p className={`text-lg font-bold ${result.downstream_impact.throughput_change_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {result.downstream_impact.throughput_change_pct > 0 ? '+' : ''}{result.downstream_impact.throughput_change_pct}%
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
