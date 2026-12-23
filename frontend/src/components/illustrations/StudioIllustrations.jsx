/**
 * Original flat, warm SVG illustrations for Offline AI Studio.
 * Palette: teal #33C6D6, blue #2563EB, orange #F26B1D, yellow #FFD208, dark #43404F, white #FFFFFF, off-white #FFF9F7.
 */

export function FeaturedChatIllustration({ className = 'h-24 w-24' }) {
  return (
    <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="10" width="84" height="76" rx="16" fill="#FFF9F7" />
      <circle cx="72" cy="26" r="10" fill="#F26B1D" />
      <rect x="18" y="34" width="44" height="30" rx="8" fill="#33C6D6" />
      <path d="M26 44h28M26 52h18" stroke="#43404F" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M28 64l-4 10 12-10" fill="#33C6D6" />
      <rect x="44" y="54" width="36" height="22" rx="7" fill="#2563EB" />
      <circle cx="55" cy="65" r="2.5" fill="#FFFFFF" />
      <circle cx="63" cy="65" r="2.5" fill="#FFFFFF" />
      <circle cx="71" cy="65" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}

export function ThumbChatIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="8" y="10" width="26" height="20" rx="6" fill="#FFFFFF" />
      <path d="M14 18h14M14 23h9" stroke="#43404F" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M15 30l-2 6 6-6" fill="#FFFFFF" />
      <circle cx="34" cy="31" r="8" fill="#FFD208" />
      <path d="M31 31h6M34 28v6" stroke="#43404F" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ThumbKnowledgeIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="10" y="7" width="28" height="34" rx="5" fill="#FFFFFF" />
      <path d="M16 17h16M16 24h16M16 31h10" stroke="#43404F" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="34" cy="34" r="7" fill="#FFD208" />
      <path d="M32 34h4M34 32v4" stroke="#43404F" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function ThumbDocsIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="6" y="11" width="36" height="26" rx="5" fill="#FFF9F7" />
      <rect x="11" y="17" width="12" height="14" rx="3" fill="#FFD208" />
      <path d="M27 20h10M27 26h7" stroke="#43404F" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function ThumbStudioIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="7" y="9" width="34" height="30" rx="6" fill="#FFFFFF" />
      <circle cx="17" cy="18" r="4" fill="#F26B1D" />
      <path d="M9 33l9-9 6 6 5-5 10 10H9z" fill="#33C6D6" />
    </svg>
  );
}

export function ThumbDeviceIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="12" y="8" width="24" height="32" rx="5" fill="#33C6D6" />
      <rect x="16" y="13" width="16" height="18" rx="2" fill="#FFFFFF" />
      <circle cx="24" cy="35.5" r="2" fill="#43404F" />
    </svg>
  );
}

export function ThumbModelsIllustration() {
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-12 w-12" aria-hidden="true">
      <rect x="12" y="12" width="24" height="24" rx="6" fill="#FFFFFF" />
      <rect x="18" y="18" width="12" height="12" rx="3" fill="#2563EB" />
      <path d="M18 8v4M30 8v4M18 36v4M30 36v4M8 18h4M8 30h4M36 18h4M36 30h4" stroke="#43404F" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
