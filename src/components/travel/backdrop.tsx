/** Soft travel scenery behind every page. Original shapes, purely decorative. */
export function TravelBackdrop() {
  return (
    <div aria-hidden className="travel-backdrop">
      {/* Hills along the bottom edge */}
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-40 w-full sm:h-56"
      >
        <path d="M0 190 210 70l150 100 180-140 220 170 190-110 210 130 280-150v190H0Z" fill="#cfe0ec" opacity="0.55" />
        <path d="M0 220c170-90 300-70 450-20s280 10 420-30 360-30 570 50v40H0Z" fill="#cfdcc4" opacity="0.6" />
        <path d="M0 245c260-50 470 20 720 0s480-50 720-5v20H0Z" fill="#f3d9c8" opacity="0.65" />
      </svg>

      {/* Clouds */}
      <svg viewBox="0 0 200 80" className="drift absolute left-[4%] top-[12%] w-44 blur-[2px]">
        <path d="M30 70a26 26 0 0 1 4-52 36 36 0 0 1 68-4 30 30 0 0 1 50 14 22 22 0 0 1 4 42Z" fill="#fff" opacity="0.9" />
      </svg>
      <svg viewBox="0 0 200 80" className="drift-slow absolute right-[8%] top-[46%] w-56 blur-[3px]">
        <path d="M30 70a26 26 0 0 1 4-52 36 36 0 0 1 68-4 30 30 0 0 1 50 14 22 22 0 0 1 4 42Z" fill="#e9e0f4" opacity="0.7" />
      </svg>

      {/* Aeroplane with its dotted trail */}
      <svg viewBox="0 0 260 90" className="drift-slow absolute right-[3%] top-[9%] w-56 opacity-60 blur-[0.6px] sm:w-72">
        <path d="M4 80C60 20 120 90 196 40" fill="none" stroke="#d99b86" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" />
        <g transform="translate(222 30) rotate(-22)" fill="#8fb3cc">
          <rect x="-26" y="-6" width="52" height="12" rx="6" />
          <path d="M-4-5 8-26h9L9-5ZM-4 5 8 26h9L9 5ZM-25-5l-3-12h7l9 12Z" />
        </g>
      </svg>

      {/* Hot-air balloon */}
      <svg viewBox="0 0 80 120" className="bob absolute right-[4%] top-[28%] hidden w-16 opacity-60 blur-[0.8px] md:block">
        <path d="M40 4C16 4 4 22 4 40c0 22 24 38 30 48h12c6-10 30-26 30-48C76 22 64 4 40 4Z" fill="#efb8a4" />
        <path d="M40 4c-12 12-14 62-6 84h12c8-22 6-72-6-84Z" fill="#fbe3c9" />
        <path d="M35 88l2 16m8-16-2 16" stroke="#b59a85" strokeWidth="1.5" />
        <rect x="32" y="103" width="16" height="12" rx="3" fill="#c39a74" />
      </svg>

      {/* Camper bus */}
      <svg viewBox="0 0 100 60" className="absolute bottom-16 right-[12%] hidden w-24 opacity-70 sm:block">
        <rect x="6" y="8" width="86" height="38" rx="12" fill="#a9c7b6" />
        <rect x="6" y="28" width="86" height="18" rx="7" fill="#fbf1e0" />
        <g fill="#dcecf5">
          <rect x="16" y="14" width="18" height="13" rx="3" />
          <rect x="40" y="14" width="18" height="13" rx="3" />
          <rect x="64" y="14" width="18" height="13" rx="3" />
        </g>
        <g fill="#6d625c">
          <circle cx="26" cy="47" r="8" />
          <circle cx="74" cy="47" r="8" />
        </g>
      </svg>

      {/* Suitcase */}
      <svg viewBox="0 0 70 70" className="absolute bottom-12 left-[10%] hidden w-14 -rotate-6 opacity-70 sm:block">
        <path d="M24 18v-6a5 5 0 0 1 5-5h12a5 5 0 0 1 5 5v6" fill="none" stroke="#a98fc0" strokeWidth="4" />
        <rect x="8" y="17" width="54" height="44" rx="9" fill="#cdbbe2" />
        <path d="M21 17v44m28-44v44" stroke="#f3ecfa" strokeWidth="5" />
      </svg>
    </div>
  );
}
