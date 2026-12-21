import { useState } from 'react';
import { LoginView } from './components/LoginView';
import { FarmerDashboard } from './components/FarmerDashboard';
import { BuyerDashboard } from './components/BuyerDashboard';
import type { UserSession } from './types';

export function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [activeView, setActiveView] = useState<'Farmer' | 'Buyer'>('Buyer');

  function handleLoginSuccess(session: UserSession) {
    setUser(session);
    setActiveView(session.role === 'Farmer' ? 'Farmer' : 'Buyer');
  }

  function handleLogout() {
    setUser(null);
  }

  if (!user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  if (activeView === 'Farmer') {
    return (
      <FarmerDashboard
        user={user}
        onSwitchToBuyer={() => setActiveView('Buyer')}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <BuyerDashboard
      user={user}
      onSwitchToFarmer={() => setActiveView('Farmer')}
      onLogout={handleLogout}
    />
  );
}

export default App;
