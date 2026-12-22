import { useCallback, useEffect, useMemo, useState } from 'react';
import { translate } from '../i18n/index.js';
import { SettingsContext } from './settingsContext.js';

const SETTINGS_KEY = 'offline-ai-studio:ui-settings';
const ONBOARDING_KEY = 'offline-ai-studio:onboarding-complete';

const DEFAULT_SETTINGS = {
  theme: 'dark', // dark | light
  accent: 'blue', // blue | violet | emerald | rose
  fontSize: 'base', // sm | base | lg
  highContrast: false,
  reducedMotion: false,
  locale: 'en', // en | hi
};

function readSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(readSettings);
  const [onboardingOpen, setOnboardingOpen] = useState(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.accent = settings.accent;
    root.dataset.fontSize = settings.fontSize;
    root.dataset.highContrast = String(Boolean(settings.highContrast));
    root.dataset.reducedMotion = String(Boolean(settings.reducedMotion));
    root.lang = settings.locale;
  }, [settings]);

  const updateSettings = useCallback((patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setOnboardingOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback((key) => translate(settings.locale, key), [settings.locale]);

  const value = useMemo(
    () => ({
      settings,
      updateSettings,
      t,
      onboardingOpen,
      setOnboardingOpen,
      completeOnboarding,
    }),
    [settings, updateSettings, t, onboardingOpen, completeOnboarding],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
