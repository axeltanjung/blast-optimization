import { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, Cell, PieChart, Pie,
} from 'recharts';
import KPICard from '../components/KPICard';
import { LoadingSpinner } from '../components/UIComponents';
import { API_BASE } from '../App';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/dashboard`)
      .then((r) => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  if (!data) return <p className="text-red-400">Failed to load dashboard data.</p>;

  const { kpis, p80_distribution, scatter_data, by_explosive } = data;

  const histData = p80_distribution.bins.map((bin, i) => ({
    bin: Math.round(bin),
    count: p80_distribution.counts[i],
  }));

  const scatterPoints = scatter_data.p80.map((p, i) => ({
    powder_factor: scatter_data.powder_factor[i],
    burden: scatter_data.burden[i],
    rock_hardness: scatter_data.rock_hardness[i],
    p80: p,
  }));

  const explosiveData = by_explosive.map((e) => ({
    name: e.explosive_type,
    mean_p80: e.mean,
    count: e.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">Dashboard</h2>
        <p className="text-sm text-gray-500 mt-1">Blast performance overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard title="Average P80" value={kpis.average_p80} unit="mm" color="blue" subtitle={`Median: ${kpis.median_p80} mm`} />
        <KPICard title="Within Target" value={kpis.pct_within_target} unit="%" color={kpis.pct_within_target > 50 ? 'green' : 'red'} subtitle={`Target: ${kpis.target_p80} mm`} />
        <KPICard title="Efficiency Gain" value={kpis.downstream_efficiency_gain_pct} unit="%" color="purple" subtitle="vs. baseline 250mm" />
        <KPICard title="Total Blasts" value={kpis.total_blasts.toLocaleString()} color="yellow" subtitle={`Avg PF: ${kpis.avg_powder_factor} kg/m³`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-mine-card border border-mine-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">P80 Distribution</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={histData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
              <XAxis dataKey="bin" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'P80 (mm)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
              <Bar dataKey="count" fill="#0c8de9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-mine-card border border-mine-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Powder Factor vs P80</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
              <XAxis dataKey="powder_factor" name="Powder Factor" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Powder Factor (kg/m³)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
              <YAxis dataKey="p80" name="P80" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'P80 (mm)', angle: -90, position: 'insideLeft', fill: '#6b7280' }} />
              <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
              <Scatter data={scatterPoints} fill="#36a9f8" fillOpacity={0.6}>
                {scatterPoints.map((_, i) => (
                  <Cell key={i} fill={scatterPoints[i].p80 <= 200 ? '#10b981' : scatterPoints[i].p80 <= 300 ? '#f59e0b' : '#ef4444'} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-mine-card border border-mine-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Rock Hardness vs P80</h3>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
              <XAxis dataKey="rock_hardness" name="Rock Hardness" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'UCS (MPa)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
              <YAxis dataKey="p80" name="P80" tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
              <Scatter data={scatterPoints} fill="#a78bfa" fillOpacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-mine-card border border-mine-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Mean P80 by Explosive Type</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={explosiveData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2d35" />
              <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 11 }} label={{ value: 'Mean P80 (mm)', position: 'insideBottom', offset: -5, fill: '#6b7280' }} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#9ca3af', fontSize: 11 }} width={100} />
              <Tooltip contentStyle={{ background: '#1e2128', border: '1px solid #2a2d35', borderRadius: 8, color: '#fff' }} />
              <Bar dataKey="mean_p80" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
