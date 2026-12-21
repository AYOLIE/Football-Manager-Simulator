import React from 'react';
import { GameProvider, useGame } from './store/gameStore';
import { AppShell } from './components/AppShell';
import { ToastBanner } from './components/Shared';
import { StartMenuPage } from './pages/StartMenuPage';
import { DashboardPage } from './pages/DashboardPage';
import { SquadPage } from './pages/SquadPage';
import { TacticsPage } from './pages/TacticsPage';
import { YouthReservePage } from './pages/YouthReservePage';
import { TrainingPage } from './pages/TrainingPage';
import { TransfersPage } from './pages/TransfersPage';
import { FinanceSponsorsPage } from './pages/FinanceSponsorsPage';
import { StaffPage } from './pages/StaffPage';
import { TablesStatsPage } from './pages/TablesStatsPage';
import { CalendarPage } from './pages/CalendarPage';
import { LiveTickerPage } from './pages/LiveTickerPage';
import { TrophyRoomPage } from './pages/TrophyRoomPage';
import { LogbookPage } from './pages/LogbookPage';

const AppContent: React.FC = () => {
  const { gameState, activeTab, toast } = useGame();

  if (!gameState) {
    return (
      <>
        <StartMenuPage />
        <ToastBanner toast={toast} />
      </>
    );
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'kader':
        return <SquadPage />;
      case 'taktik':
        return <TacticsPage />;
      case 'nachwuchs':
        return <YouthReservePage />;
      case 'training':
        return <TrainingPage />;
      case 'transfers':
        return <TransfersPage />;
      case 'finanzen':
        return <FinanceSponsorsPage />;
      case 'staff':
        return <StaffPage />;
      case 'tabellen':
        return <TablesStatsPage />;
      case 'kalender':
        return <CalendarPage />;
      case 'liveticker':
        return <LiveTickerPage />;
      case 'trophaeen':
        return <TrophyRoomPage />;
      case 'logbuch':
        return <LogbookPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <AppShell>{renderPage()}</AppShell>
      <ToastBanner toast={toast} />
    </>
  );
};

export function App() {
  return (
    <GameProvider>
      <AppContent />
    </GameProvider>
  );
}

export default App;
