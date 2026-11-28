import { createContext, useContext, type ReactNode } from 'react';
import {
  useSmartLinkGuestSettings,
  type SmartLinkGuestSettingsState,
} from './useSmartLinkGuestSettings';

const SmartLinkGuestSettingsContext = createContext<SmartLinkGuestSettingsState | null>(null);

export function SmartLinkGuestSettingsProvider({ children }: { children: ReactNode }) {
  const value = useSmartLinkGuestSettings();
  return (
    <SmartLinkGuestSettingsContext.Provider value={value}>{children}</SmartLinkGuestSettingsContext.Provider>
  );
}

export function useSmartLinkGuestSettingsContext() {
  const ctx = useContext(SmartLinkGuestSettingsContext);
  if (!ctx) {
    throw new Error('useSmartLinkGuestSettingsContext must be used within SmartLinkGuestSettingsProvider');
  }
  return ctx;
}