import { NavLink, Route, Routes } from 'react-router';
import { AuthGate } from './AuthGate.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Placeholder } from './pages/Placeholder.tsx';
import { Settings } from './pages/Settings.tsx';
import { Today } from './pages/Today.tsx';
import { ModulesProvider } from './useModules.tsx';

const nav = [
  { to: '/', label: 'Today' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/weekly', label: 'Weekly' },
  { to: '/settings', label: 'Settings' },
];

export function App() {
  return <AuthGate>{(userId) => <SignedIn key={userId} />}</AuthGate>;
}

function SignedIn() {
  return (
    <>
      <ModulesProvider>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/check-in/:date?" element={<Placeholder title="Check-in" />} />
          <Route path="/workout/:id?" element={<Placeholder title="Log a workout" />} />
          <Route path="/spending" element={<Placeholder title="Spending" />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/strength/:exerciseId?" element={<Placeholder title="Strength" />} />
          <Route path="/calendar" element={<Placeholder title="Calendar" />} />
          <Route path="/weekly" element={<Placeholder title="Weekly summary" />} />
          <Route path="/data" element={<Placeholder title="Import and export" />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </ModulesProvider>
      <nav aria-label="Main">
        {nav.map(({ to, label }) => (
          <NavLink key={to} to={to} end>{label}</NavLink>
        ))}
      </nav>
    </>
  );
}
