import React from 'react';
import { type RoutePath } from './types';

export const NavContext = React.createContext<{
  pathname: RoutePath;
  navigate: (next: RoutePath) => void;
} | null>(null);

export function useDashNav() {
  const ctx = React.useContext(NavContext);
  if (!ctx) throw new Error('useDashNav must be used inside RoundOneJobTrackerDashboard');
  return ctx;
}
