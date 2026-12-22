import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Cpu, MonitorSmartphone, Sparkles, X } from 'lucide-react';
import { useDevice } from '../../hooks/useDevice.js';
import { useSettings } from '../../hooks/useSettings.js';

export default function OnboardingWizard() {
  const { device } = useDevice();
  const { onboardingOpen, completeOnboarding } = useSettings();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  if (!onboardingOpen || !device) return null;

  const steps = [
    {
      title: 'Welcome to Offline AI Studio',
      icon: Sparkles,
      body: (
        <div className="space-y-3 text-xs text-slate-300">
          <p className="leading-relaxed">
            Run generative AI locally on Windows (Ollama) and Android (WebLLM + WebGPU) with zero cloud APIs,
            private history, RAG, voice, OCR, and Document Studio.
          </p>
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3 text-emerald-200">
            <CheckCircle2 size={14} className="mb-1 inline" /> No prompts or documents ever leave your device.
          </div>
        </div>
      ),
    },
    {
      title: 'Detected Hardware & Tier',
      icon: MonitorSmartphone,
      body: (
        <div className="space-y-2 text-xs text-slate-300">
          <p>
            Platform: <strong className="text-white">{device.platform}</strong> · Tier:{' '}
            <strong className="uppercase text-blue-300">{device.tier}</strong> (estimated)
          </p>
          <p>
            WebGPU: <strong className="text-white">{device.webGPU ? 'Available' : 'Unavailable'}</strong> ·
            Recommended engine:{' '}
            <strong className="uppercase text-violet-300">{device.recommendation.engine}</strong>
          </p>
          <p className="rounded-xl border border-white/8 bg-white/[0.03] p-3 text-[11px] text-slate-400">
            {device.recommendation.note}
          </p>
        </div>
      ),
    },
    {
      title: 'Recommended Starter Model',
      icon: Cpu,
      body: (
        <div className="space-y-3 text-xs text-slate-300">
          <div className="rounded-xl border border-blue-400/20 bg-blue-500/[0.06] p-3">
            <p className="font-semibold text-white">{device.recommendation.modelLabel}</p>
            <p className="mt-1 text-[11px] text-slate-300">
              Context: {device.recommendation.contextLength.toLocaleString()} tokens · Max output:{' '}
              {device.recommendation.maxOutputTokens.toLocaleString()} tokens
            </p>
          </div>
          <p className="text-[11px] text-slate-400">
            Downloads never start automatically. Open <strong>Models</strong> whenever you are ready to review
            exact sizes and confirm downloading or loading a model.
          </p>
        </div>
      ),
    },
  ];

  const current = steps[step];
  const Icon = current.icon;

  return (
    <div
      className="fixed inset-0 z-[95] grid place-items-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-slate-950 p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 text-blue-300">
              <Icon size={20} />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Step {step + 1} of {steps.length}
              </p>
              <h2 id="onboarding-title" className="text-base font-semibold text-white">
                {current.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={completeOnboarding}
            aria-label="Skip onboarding"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mb-5">{current.body}</div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={completeOnboarding}
            className="text-xs text-slate-400 hover:text-white"
          >
            Skip
          </button>

          <div className="flex gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300"
              >
                Back
              </button>
            ) : null}
            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white"
              >
                Next <ArrowRight size={13} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  completeOnboarding();
                  navigate('/models');
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-medium text-white"
              >
                Open Models <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
