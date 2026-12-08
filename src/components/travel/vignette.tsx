/**
 * A little scene for the top of a trip card, picked from the trip's id so it
 * stays the same. It is ornament, not a picture of the destination.
 */
export function Vignette({ seed }: { seed: string }) {
  const scene = [...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 3;
  const sky = ["#A9D8E4", "#F7B9A1", "#FBD89A"][scene];

  return (
    <svg aria-hidden viewBox="0 0 320 72" preserveAspectRatio="xMidYMax slice" className="block h-auto w-full">
      <rect width="320" height="72" fill={sky} />
      <circle cx="262" cy="30" r="12" fill="#F4B544" />
      {scene === 0 && (
        <>
          <path d="M0 72V52l52-30 34 26 46-34 62 46 44-24 82 36Z" fill="#5FA3B0" />
          <path d="M0 72V60c70-16 140 10 210-2s80-6 110 0v14Z" fill="#0E5E6F" />
        </>
      )}
      {scene === 1 && (
        <>
          <path d="M0 72V48h320v24Z" fill="#3E93A3" />
          <path d="M24 58q10-6 20 0t20 0M190 62q10-6 20 0t20 0" fill="none" stroke="#FFFAF1" strokeWidth="2" />
          <path d="M96 22h12l4 36H92Z" fill="#FFFAF1" />
          <path d="M94 22h16l-8-9Z" fill="#B23D18" />
          <path d="M0 72V56c40-12 90-4 130 16Z" fill="#E9C98F" />
        </>
      )}
      {scene === 2 && (
        <>
          <path d="M0 72V54c60-30 110 6 170-6s100-18 150 2v22Z" fill="#E9C98F" />
          <path d="M0 72V62c90-20 160 14 320-8v18Z" fill="#D9AE6C" />
          <path d="M72 10c-12 0-19 8-19 17 0 10 11 17 15 23h8c4-6 15-13 15-23 0-9-7-17-19-17Z" fill="#B23D18" />
          <path d="M72 10c-6 7-7 29-3 40h6c4-11 3-33-3-40Z" fill="#FFFAF1" />
          <rect x="68" y="55" width="8" height="6" rx="1.5" fill="#7a5a45" />
        </>
      )}
    </svg>
  );
}
