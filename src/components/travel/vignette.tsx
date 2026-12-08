/**
 * A little scene for the top of a trip card, picked from the trip's id so it
 * stays the same. It is ornament, not a picture of the destination.
 */
export function Vignette({ seed }: { seed: string }) {
  const scene = [...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 3;
  const sky = ["var(--art-sky)", "var(--art-sky-2)", "var(--art-sky-3)"][scene];

  return (
    <svg aria-hidden viewBox="0 0 320 72" preserveAspectRatio="xMidYMax slice" className="block h-auto w-full">
      <rect width="320" height="72" fill={sky} />
      <g fill="var(--art-star)">
        <circle cx="30" cy="14" r="0.9" className="art-twinkle" />
        <circle cx="140" cy="9" r="1.1" className="art-twinkle" style={{ animationDelay: "0.8s" }} />
        <circle cx="204" cy="22" r="0.8" className="art-twinkle" style={{ animationDelay: "1.6s" }} />
        <circle cx="300" cy="12" r="1" className="art-twinkle" style={{ animationDelay: "2.2s" }} />
      </g>
      <circle cx="262" cy="30" r="22" fill="var(--art-sun-glow)" className="art-glow" />
      <circle cx="262" cy="30" r="12" fill="var(--art-sun)" />
      {scene === 0 && (
        <>
          <path d="M0 72V52l52-30 34 26 46-34 62 46 44-24 82 36Z" fill="var(--art-mount)" />
          <path d="m124 18 8 6-5 0-3 4-4-4Z" fill="var(--art-snow)" />
          <path d="M0 72V60c70-16 140 10 210-2s80-6 110 0v14Z" fill="var(--art-mount-2)" />
        </>
      )}
      {scene === 1 && (
        <>
          <path d="M0 72V48h320v24Z" fill="var(--art-water)" />
          <path
            d="M24 58q10-6 20 0t20 0M190 62q10-6 20 0t20 0"
            fill="none"
            stroke="var(--art-snow)"
            strokeWidth="2"
            className="art-bob"
          />
          <path d="M96 22h12l4 36H92Z" fill="var(--art-paper)" />
          <path d="M94 22h16l-8-9Z" fill="var(--art-trail)" />
          <path d="M98 30h8v4h-8Z" fill="var(--art-sun)" className="art-glow" />
          <path d="M0 72V56c40-12 90-4 130 16Z" fill="var(--art-dune)" />
        </>
      )}
      {scene === 2 && (
        <>
          <path d="M0 72V54c60-30 110 6 170-6s100-18 150 2v22Z" fill="var(--art-dune)" />
          <path d="M0 72V62c90-20 160 14 320-8v18Z" fill="var(--art-dune-2)" />
          <g className="art-float">
            <path d="M72 10c-12 0-19 8-19 17 0 10 11 17 15 23h8c4-6 15-13 15-23 0-9-7-17-19-17Z" fill="var(--art-trail)" />
            <path d="M72 10c-6 7-7 29-3 40h6c4-11 3-33-3-40Z" fill="var(--art-sun)" />
            <rect x="68" y="55" width="8" height="6" rx="1.5" fill="var(--art-ink)" opacity="0.7" />
          </g>
        </>
      )}
    </svg>
  );
}
