import { useContext } from 'react';
import { SettingsContext } from '../context/settingsContext.js';

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside a SettingsProvider.');
  return ctx;
}
