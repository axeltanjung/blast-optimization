import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import BlastDesign from './pages/BlastDesign';
import Optimization from './pages/Optimization';
import Simulation from './pages/Simulation';

const API_BASE = '/api';

export { API_BASE };

export default function App() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/design" element={<BlastDesign />} />
          <Route path="/optimization" element={<Optimization />} />
          <Route path="/simulation" element={<Simulation />} />
        </Routes>
      </main>
    </div>
  );
}
