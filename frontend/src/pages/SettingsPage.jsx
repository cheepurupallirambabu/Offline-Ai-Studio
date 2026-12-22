import { useEffect, useState } from 'react';
import { BarChart3, Globe, Palette, Settings, Sparkles } from 'lucide-react';
import { useSettings } from '../hooks/useSettings.js';
import { useModels } from '../hooks/useModels.js';
import { useChat } from '../hooks/useChat.js';
import { localDb } from '../services/localDb.js';
import { LOCALES } from '../i18n/index.js';

export default function SettingsPage() {
  const { settings, updateSettings, t, setOnboardingOpen } = useSettings();
  const { benchmarks, storageSummary } = useModels();
  const { conversations } = useChat();
  const [galleryCount, setGalleryCount] = useState(0);

  useEffect(() => {
    localDb.imageGallery
      .count()
      .then(setGalleryCount)
      .catch(() => undefined);
  }, []);

  const totalMessages = conversations.reduce((sum, c) => sum + (c.messageCount || 0), 0);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
            <Settings size={22} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">{t('settings.title')}</h1>
            <p className="text-xs text-slate-400">{t('settings.subtitle')}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Palette size={16} className="text-violet-400" />
            {t('settings.theme')} &amp; Accessibility
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-slate-400">
              {t('settings.theme')}
              <select
                value={settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="dark">Dark (Glassmorphic)</option>
                <option value="light">Light</option>
              </select>
            </label>

            <label className="text-xs text-slate-400">
              {t('settings.accent')}
              <select
                value={settings.accent}
                onChange={(e) => updateSettings({ accent: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="blue">Blue / Violet</option>
                <option value="emerald">Emerald</option>
                <option value="rose">Rose</option>
                <option value="amber">Amber</option>
              </select>
            </label>

            <label className="text-xs text-slate-400">
              {t('settings.fontSize')}
              <select
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                <option value="sm">Small (14 px)</option>
                <option value="base">Default (16 px)</option>
                <option value="lg">Large (18 px)</option>
              </select>
            </label>

            <label className="text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Globe size={12} /> {t('settings.language')}
              </span>
              <select
                value={settings.locale}
                onChange={(e) => updateSettings({ locale: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white"
              >
                {Object.values(LOCALES).map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-2 border-t border-white/8 pt-3 text-xs text-slate-300">
            <label className="flex cursor-pointer items-center justify-between">
              <span>{t('settings.highContrast')}</span>
              <input
                type="checkbox"
                checked={settings.highContrast}
                onChange={(e) => updateSettings({ highContrast: e.target.checked })}
                className="size-4 accent-blue-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between">
              <span>{t('settings.reducedMotion')}</span>
              <input
                type="checkbox"
                checked={settings.reducedMotion}
                onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
                className="size-4 accent-violet-500"
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-white/8 bg-slate-950/55 p-5 backdrop-blur-xl">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <BarChart3 size={16} className="text-emerald-400" />
            {t('settings.usageStats')}
          </h2>

          <div className="grid grid-cols-2 gap-3 text-center">
            {[
              { label: 'Saved conversations', value: conversations.length },
              { label: 'Total messages', value: totalMessages },
              { label: 'Installed models', value: storageSummary.installedCount },
              { label: 'Benchmarks / Gallery', value: `${benchmarks.length} / ${galleryCount}` },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-white/6 bg-white/[0.03] p-3">
                <p className="text-xl font-semibold text-white">{stat.value}</p>
                <p className="text-[11px] text-slate-400">{stat.label}</p>
              </div>
            ))}
          </div>

          <div className="border-t border-white/8 pt-3">
            <h3 className="mb-2 text-xs font-semibold text-slate-300">{t('settings.onboarding')}</h3>
            <button
              type="button"
              onClick={() => setOnboardingOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs text-white hover:bg-white/10"
            >
              <Sparkles size={13} /> {t('settings.reopenWizard')}
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            Shortcuts: <code>Ctrl+K</code> Command Palette · <code>Ctrl+Shift+N</code> New Chat ·{' '}
            <code>Esc</code> Close dialogs.
          </p>
        </section>
      </div>
    </div>
  );
}
