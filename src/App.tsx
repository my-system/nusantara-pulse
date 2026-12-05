import { useEffect } from 'react';
import { BrowserRouter } from 'react-router';
import { AppRouter } from './app/router';
import { useBpsSyncStore } from './data/bpsSyncStore';

export default function App() {
  useEffect(() => {
    void useBpsSyncStore.getState().hydrateFromServer(false);
  }, []);

  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  );
}
