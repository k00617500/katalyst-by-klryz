/** One looping illustration per achievement: quiet grey shapes, with orange for whatever moves. */
export function AchievementVisual({ id }: { id: string }) {
  return (
    <svg className="av" viewBox="0 0 200 100" aria-hidden="true">
      {visuals[id] ?? visuals["silver-medal-academic-award"]}
    </svg>
  );
}

const delay = (seconds: number) => ({ animationDelay: `${seconds}s` });
const star = "M0-9 2.6-2.8 9-2.8 4 1.4 5.6 8 0 4.2-5.6 8-4 1.4-9-2.8-2.6-2.8Z";

const visuals: Record<string, React.ReactNode> = {
  // Service: a heart beating, with rings spreading from it.
  "college-service-awardee": (
    <>
      {[0, 0.8, 1.6].map((d) => <circle key={d} className="av-stroke-hot av-ripple" style={delay(d)} cx="100" cy="50" r="26" />)}
      <path className="av-hot av-beat" d="M100 72C72 55 76 32 90 32c6 0 9 4 10 7 1-3 4-7 10-7 14 0 18 23-10 40Z" />
    </>
  ),
  // Medal swinging on its ribbon.
  "silver-medal-academic-award": (
    <g className="av-swing">
      <path className="av-base" d="M78 4h16l12 44H92ZM106 4h16l-14 44h-14Z" />
      <circle className="av-base" cx="100" cy="66" r="24" />
      <path className="av-hot" transform="translate(100 66) scale(1.3)" d={star} />
    </g>
  ),
  // Graduation cap with twinkling honours.
  "high-honors-antique-nhs": (
    <>
      <path className="av-base" d="M100 28 152 48 100 68 48 48Z" />
      <path className="av-base" d="M74 62v16c14 10 38 10 52 0V62l-26 10Z" />
      <path className="av-stroke-hot av-swing" d="M140 52v26" />
      {[[44, 24, 0], [158, 22, 0.5], [100, 12, 1]].map(([x, y, d]) => (
        <g key={x} transform={`translate(${x} ${y})`}><path className="av-hot av-twinkle" style={delay(d)} d={star} /></g>
      ))}
    </>
  ),
  // Podium rising, third step lit.
  "nextgenph-2025": (
    <>
      <rect className="av-base av-rise" x="52" y="42" width="30" height="50" rx="4" />
      <rect className="av-base av-rise" style={delay(0.2)} x="85" y="24" width="30" height="68" rx="4" />
      <rect className="av-hot av-rise" style={delay(0.4)} x="118" y="56" width="30" height="36" rx="4" />
    </>
  ),
  // A small network firing.
  "aideas-2025": (
    <>
      <path className="av-stroke" d="M50 25 100 50 50 75M100 50 150 25M100 50 150 75M50 25V75M150 25V75" />
      <path className="av-stroke-hot av-flow" d="M50 25 100 50 150 75M50 75 100 50 150 25" />
      {[[50, 25], [50, 75], [150, 25], [150, 75]].map(([x, y]) => <circle key={`${x}-${y}`} className="av-base" cx={x} cy={y} r="9" />)}
      <circle className="av-hot av-beat" cx="100" cy="50" r="13" />
    </>
  ),
  // Infographic bars and a trend line.
  "dti-infographics": (
    <>
      {[34, 52, 42, 68].map((h, i) => <rect key={h} className="av-base av-rise" style={delay(i * 0.18)} x={54 + i * 26} y={90 - h} width="16" height={h} rx="3" />)}
      <path className="av-stroke-hot av-draw" pathLength="1" d="M58 50 88 32 114 40 146 10" />
    </>
  ),
  // Rocket lifting off.
  "dict-philippine-startup-challenge-7": (
    <>
      <g className="av-float">
        <path className="av-base" d="M100 10c16 14 18 34 12 52H88c-6-18-4-38 12-52ZM88 48 74 68l14-4ZM112 48l14 20-14-4Z" />
        <circle className="av-hot" cx="100" cy="36" r="8" />
        <path className="av-hot av-flame" d="M90 66h20l-10 24Z" />
      </g>
      {[[52, 20, 0], [150, 30, 0.6], [62, 60, 1.1]].map(([x, y, d]) => <path key={x} className="av-stroke av-streak" style={delay(d)} d={`M${x} ${y}v16`} />)}
    </>
  ),
  // A pen writing lines of copy.
  "journalism-recognition": (
    <>
      <rect className="av-base" x="52" y="8" width="96" height="84" rx="8" />
      {[28, 46, 64].map((y, i) => <path key={y} className="av-stroke-hot av-draw" style={delay(i * 0.5)} pathLength="1" d={`M66 ${y}q8-7 16 0t16 0 16 0 ${i === 2 ? 0 : 16} 0`} />)}
    </>
  ),
  // Page layout blocks settling into place.
  "nspc-2017": (
    <>
      <rect className="av-base" x="52" y="6" width="96" height="88" rx="8" />
      <rect className="av-hot av-snap" x="62" y="16" width="76" height="18" rx="3" />
      <rect className="av-paper av-snap" style={delay(0.25)} x="62" y="40" width="34" height="44" rx="3" />
      <rect className="av-paper av-snap" style={delay(0.5)} x="102" y="40" width="36" height="20" rx="3" />
      <rect className="av-hot av-snap" style={delay(0.75)} x="102" y="64" width="36" height="20" rx="3" />
    </>
  ),
};
