import { NavLink, Route, Routes } from 'react-router';
import { AuthGate } from './AuthGate.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { GoalPage } from './pages/GoalPage.tsx';
import { Goals } from './pages/Goals.tsx';
import { New, NewModule } from './pages/New.tsx';
import { CustomPackagePage, PackagePage } from './pages/PackagePage.tsx';
import { Placeholder } from './pages/Placeholder.tsx';
import { Settings } from './pages/Settings.tsx';
import { Today } from './pages/Today.tsx';
import { Workout } from './pages/Workout.tsx';
import { ModulesProvider } from './useModules.tsx';

const nav = [
  { to: '/', label: 'Today' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/goals', label: 'Goals' },
  { to: '/settings', label: 'Settings' },
];

export function App() {
  return <AuthGate>{(userId) => <SignedIn key={userId} />}</AuthGate>;
}

function SignedIn() {
  return (
    <ModulesProvider>
      <main>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/day/:date" element={<Today />} />
          <Route path="/workout/:id" element={<Workout />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/calendar" element={<Placeholder title="Calendar" />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/goals/new/:preset" element={<GoalPage />} />
          <Route path="/goals/:id" element={<GoalPage />} />
          <Route path="/new" element={<New />} />
          <Route path="/new/module" element={<NewModule />} />
          <Route path="/new/package" element={<CustomPackagePage />} />
          <Route path="/new/package/:packageId" element={<CustomPackagePage />} />
          <Route path="/new/:packageId" element={<PackagePage />} />
          <Route path="/data" element={<Placeholder title="Import and export" />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
      <nav aria-label="Main">
        {nav.map(({ to, label }) => (
          <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
        ))}
      </nav>
    </ModulesProvider>
  );
}
