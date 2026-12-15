export { detectSceneArtTheme, type SceneArtTheme } from '../utils/sceneTheme';
import type { SceneArtTheme } from '../utils/sceneTheme';

export function SceneIllustration({
  theme,
  className = ''
}: {
  theme: SceneArtTheme;
  className?: string;
}) {
  if (theme === 'campus') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="campSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#090d1a" />
            <stop offset="60%" stopColor="#121a2d" />
            <stop offset="100%" stopColor="#1b1524" />
          </linearGradient>
          <radialGradient id="redWindowGlow" cx="72%" cy="44%" r="34%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.62" />
            <stop offset="45%" stopColor="#dc2626" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#campSky)" />
        <rect width="800" height="260" fill="url(#redWindowGlow)" />
        {/* Storm clouds */}
        <ellipse cx="180" cy="45" rx="190" ry="38" fill="#1e293b" opacity="0.45" />
        <ellipse cx="560" cy="36" rx="220" ry="42" fill="#1e293b" opacity="0.38" />
        {/* Old science building silhouette */}
        <path
          d="M0 260 L0 120 L110 120 L110 88 L220 88 L220 112 L340 112 L340 62 L660 62 L660 105 L800 105 L800 260 Z"
          fill="#0c111d"
        />
        {/* Building roof cornice */}
        <rect x="334" y="58" width="332" height="6" fill="#1e293b" />
        {/* Dark classroom windows */}
        {[365, 415, 465, 515, 565].map((x) => (
          <g key={x}>
            <rect x={x} y="82" width="32" height="22" rx="2" fill="#172033" />
            <rect x={x} y="118" width="32" height="22" rx="2" fill="#151d2e" />
            <rect x={x} y="154" width="32" height="22" rx="2" fill="#131b2b" />
          </g>
        ))}
        {/* Eerie glowing crimson 404 window */}
        <rect x="608" y="82" width="34" height="24" rx="2" fill="#ef4444" opacity="0.92" />
        <rect x="612" y="86" width="26" height="16" rx="1" fill="#fca5a5" opacity="0.65" />
        <line x1="625" y1="82" x2="625" y2="106" stroke="#7f1d1d" strokeWidth="1.5" />
        {/* Faint green exit lamp on floor 1 */}
        <rect x="466" y="196" width="22" height="8" rx="2" fill="#22c55e" opacity="0.55" />
        {/* 19Hz acoustic resonance wave overlay */}
        <path
          d="M0 226 Q 40 214, 80 226 T 160 226 T 240 226 T 320 226 T 400 226 T 480 226 T 560 226 T 640 226 T 720 226 T 800 226"
          fill="none"
          stroke="#f87171"
          strokeWidth="1.4"
          opacity="0.34"
        />
        {/* Diagonal rain streaks */}
        <g stroke="#93c5fd" strokeWidth="1" opacity="0.22">
          {[40, 110, 175, 250, 320, 395, 470, 540, 625, 700, 760].map((x, idx) => (
            <line key={x} x1={x} y1={(idx * 23) % 80} x2={x - 28} y2={((idx * 23) % 80) + 120} />
          ))}
        </g>
      </svg>
    );
  }

  if (theme === 'tutorial') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="watchBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#141118" />
            <stop offset="55%" stopColor="#1f1814" />
            <stop offset="100%" stopColor="#0f1119" />
          </linearGradient>
          <radialGradient id="brassGlow" cx="72%" cy="46%" r="42%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.45" />
            <stop offset="55%" stopColor="#b45309" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#b45309" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#watchBg)" />
        <rect width="800" height="260" fill="url(#brassGlow)" />
        {/* Large ornate antique clockwork rings */}
        <g transform="translate(610, 128)" fill="none" stroke="#e2ab53">
          <circle r="92" strokeWidth="1.5" opacity="0.28" strokeDasharray="6 6" />
          <circle r="72" strokeWidth="2.2" opacity="0.46" />
          <circle r="54" strokeWidth="1" opacity="0.32" />
          <circle r="10" fill="#fbbf24" fillOpacity="0.35" strokeWidth="1.5" opacity="0.8" />
          {/* Clock hands */}
          <line x1="0" y1="0" x2="-12" y2="-44" strokeWidth="2.6" strokeLinecap="round" opacity="0.75" />
          <line x1="0" y1="0" x2="36" y2="-16" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
          {/* Roman tick marks */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="0"
              y1="-64"
              x2="0"
              y2="-70"
              strokeWidth="2"
              opacity="0.55"
              transform={`rotate(${deg})`}
            />
          ))}
        </g>
        {/* Secondary interlocking gear */}
        <g transform="translate(490, 195)" fill="none" stroke="#d97706" opacity="0.28">
          <circle r="44" strokeWidth="2" strokeDasharray="8 6" />
          <circle r="24" strokeWidth="1.2" />
        </g>
        {/* Star-copper stardust trail */}
        <g fill="#fde68a">
          {[
            [180, 195, 2.2], [230, 182, 1.8], [285, 174, 2.5], [340, 165, 1.6],
            [405, 152, 2.2], [468, 146, 1.9], [532, 134, 2.8], [670, 74, 2]
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} opacity={0.45 + (i % 3) * 0.18} />
          ))}
        </g>
        {/* Subtle rain streaks */}
        <g stroke="#e2e8f0" strokeWidth="0.9" opacity="0.14">
          {[90, 170, 260, 350, 440, 720].map((x, idx) => (
            <line key={x} x1={x} y1={(idx * 17) % 60} x2={x - 20} y2={((idx * 17) % 60) + 110} />
          ))}
        </g>
      </svg>
    );
  }

  if (theme === 'train') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="trainSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a121f" />
            <stop offset="65%" stopColor="#162235" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
          <radialGradient id="trainLamp" cx="62%" cy="62%" r="44%">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#trainSky)" />
        <rect width="800" height="260" fill="url(#trainLamp)" />
        {/* Moon in mist */}
        <circle cx="675" cy="58" r="24" fill="#e2e8f0" opacity="0.72" />
        <circle cx="675" cy="58" r="46" fill="#93c5fd" opacity="0.12" />
        {/* Drifting steam plumes */}
        <g fill="#cbd5e1" opacity="0.14">
          <ellipse cx="210" cy="82" rx="110" ry="26" />
          <ellipse cx="350" cy="68" rx="140" ry="30" />
          <ellipse cx="520" cy="88" rx="120" ry="22" />
        </g>
        {/* Express train carriage silhouettes */}
        <rect x="0" y="138" width="800" height="66" fill="#0b1019" />
        <rect x="0" y="132" width="800" height="7" fill="#1e293b" />
        {/* Warm amber coach windows */}
        {[80, 145, 210, 275, 360, 425, 490, 555, 640, 705].map((x, idx) => (
          <rect
            key={x}
            x={x}
            y="150"
            width="42"
            height="24"
            rx="3"
            fill={idx === 5 ? '#334155' : '#fbbf24'}
            opacity={idx === 5 ? 0.35 : 0.72}
          />
        ))}
        {/* Bridge arches & rails */}
        <rect x="0" y="204" width="800" height="10" fill="#0f172a" />
        <path
          d="M0 260 L0 214 Q 80 214 80 260 L120 260 Q 120 214 200 214 Q 280 214 280 260 L320 260 Q 320 214 400 214 Q 480 214 480 260 L520 260 Q 520 214 600 214 Q 680 214 680 260 L800 260 Z"
          fill="#070a10"
        />
      </svg>
    );
  }

  if (theme === 'dnd_academy') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="arcSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0e0b22" />
            <stop offset="55%" stopColor="#1b1538" />
            <stop offset="100%" stopColor="#121c36" />
          </linearGradient>
          <radialGradient id="arcOrb" cx="70%" cy="40%" r="38%">
            <stop offset="0%" stopColor="#818cf8" stopOpacity="0.48" />
            <stop offset="50%" stopColor="#c084fc" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#arcSky)" />
        <rect width="800" height="260" fill="url(#arcOrb)" />
        {/* Astrolabe rings */}
        <g transform="translate(590, 118)" fill="none" stroke="#c084fc">
          <circle r="86" strokeWidth="1.2" opacity="0.34" strokeDasharray="4 6" />
          <ellipse rx="84" ry="30" stroke="#60a5fa" strokeWidth="1.4" opacity="0.42" transform="rotate(-18)" />
          <ellipse rx="72" ry="26" stroke="#fbbf24" strokeWidth="1.2" opacity="0.38" transform="rotate(24)" />
          <circle r="14" fill="#e0e7ff" fillOpacity="0.22" stroke="#fde68a" strokeWidth="1.6" />
        </g>
        {/* Spire silhouettes */}
        <path
          d="M0 260 L0 190 L90 190 L125 110 L160 190 L250 190 L270 150 L290 190 L520 190 L570 92 L590 40 L610 92 L660 190 L800 190 L800 260 Z"
          fill="#090a18"
        />
        {/* Starfield */}
        <g fill="#f8fafc">
          {[
            [68, 42, 1.5], [140, 68, 1.2], [220, 38, 1.8], [310, 56, 1.4],
            [405, 34, 2], [472, 74, 1.2], [690, 44, 1.8], [748, 86, 1.4]
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} opacity={0.45 + (i % 3) * 0.2} />
          ))}
        </g>
      </svg>
    );
  }

  if (theme === 'dnd_ruins') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ruinSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#121629" />
            <stop offset="58%" stopColor="#241e2f" />
            <stop offset="100%" stopColor="#2e1d18" />
          </linearGradient>
          <radialGradient id="campFireGlow" cx="72%" cy="76%" r="42%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.6" />
            <stop offset="48%" stopColor="#ea580c" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#ruinSky)" />
        <rect width="800" height="260" fill="url(#campFireGlow)" />
        {/* Distant twilight mountains */}
        <path d="M0 190 L130 98 L250 165 L390 88 L540 168 L690 102 L800 160 L800 260 L0 260 Z" fill="#131524" />
        {/* Ancient sunstone archway silhouette */}
        <path
          d="M520 260 L520 112 L552 112 L552 84 L668 84 L668 112 L700 112 L700 260 L664 260 L664 134 Q 610 100 556 134 L556 260 Z"
          fill="#0b0d16"
        />
        {/* Glowing sunstone runes on arch */}
        <g stroke="#fbbf24" strokeWidth="1.6" opacity="0.65" fill="none">
          <circle cx="610" cy="100" r="8" />
          <line x1="538" y1="145" x2="538" y2="165" />
          <line x1="682" y1="145" x2="682" y2="165" />
        </g>
        {/* Foreground hillside & pine silhouettes */}
        <path d="M0 260 L0 198 Q 220 175 430 206 T 800 196 L800 260 Z" fill="#090b12" />
        {/* Floating campfire sparks */}
        <g fill="#fdba74">
          {[
            [565, 198, 2.3], [595, 174, 1.8], [620, 152, 2.1], [642, 186, 1.6],
            [584, 134, 1.4], [612, 118, 1.7], [492, 178, 1.4]
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} opacity={0.55 + (i % 3) * 0.16} />
          ))}
        </g>
      </svg>
    );
  }

  if (theme === 'lighthouse') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="lhSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#08131d" />
            <stop offset="65%" stopColor="#122634" />
            <stop offset="100%" stopColor="#0c1b24" />
          </linearGradient>
          <linearGradient id="lhBeam" x1="1" y1="0.2" x2="0" y2="0.6">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="800" height="260" fill="url(#lhSky)" />
        <polygon points="620,62 120,160 120,105" fill="url(#lhBeam)" />
        <rect x="606" y="72" width="28" height="106" fill="#0d1720" />
        <circle cx="620" cy="62" r="10" fill="#fde68a" opacity="0.9" />
        <path d="M0 260 L0 198 Q 220 184 440 202 T 800 180 L800 260 Z" fill="#081118" />
      </svg>
    );
  }

  if (theme === 'acorn_bell') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="acornSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#14231b" />
            <stop offset="60%" stopColor="#263826" />
            <stop offset="100%" stopColor="#1c1912" />
          </linearGradient>
          <radialGradient id="acornGlow" cx="62%" cy="46%" r="44%">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#acornSky)" />
        <rect width="800" height="260" fill="url(#acornGlow)" />
        <g fill="#fde68a" opacity="0.72">
          <circle cx="520" cy="88" r="3" />
          <circle cx="580" cy="120" r="2.2" />
          <circle cx="660" cy="76" r="2.8" />
          <circle cx="440" cy="140" r="2" />
        </g>
        <path d="M0 260 L0 194 Q 240 165 510 195 T 800 172 L800 260 Z" fill="#121c14" />
      </svg>
    );
  }

  if (theme === 'celadon_town') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="celadonSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d181e" />
            <stop offset="60%" stopColor="#172a30" />
            <stop offset="100%" stopColor="#0f1b20" />
          </linearGradient>
          <radialGradient id="lanternRed" cx="72%" cy="48%" r="36%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#celadonSky)" />
        <rect width="800" height="260" fill="url(#lanternRed)" />
        <path d="M0 260 L0 148 Q 140 132 280 166 Q 420 112 560 156 L800 140 L800 260 Z" fill="#0c1418" />
        <ellipse cx="585" cy="112" rx="10" ry="14" fill="#f97316" opacity="0.82" />
        <ellipse cx="645" cy="118" rx="10" ry="14" fill="#ef4444" opacity="0.78" />
      </svg>
    );
  }

  if (theme === 'sky_ark') {
    return (
      <svg
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skyArkBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2c2432" />
            <stop offset="55%" stopColor="#5a3e30" />
            <stop offset="100%" stopColor="#1e1b24" />
          </linearGradient>
          <radialGradient id="skySun" cx="68%" cy="42%" r="48%">
            <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#fcd34d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#skyArkBg)" />
        <rect width="800" height="260" fill="url(#skySun)" />
        <ellipse cx="220" cy="215" rx="260" ry="52" fill="#e7d7c1" opacity="0.16" />
        <ellipse cx="610" cy="210" rx="280" ry="56" fill="#fde68a" opacity="0.14" />
      </svg>
    );
  }

  if (theme === 'orpheus') {
    return (
      <svg
        data-scene-theme="orpheus"
        viewBox="0 0 800 260"
        preserveAspectRatio="xMidYMid slice"
        className={`w-full h-full block ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="orpheusAbyss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#050b14" />
            <stop offset="56%" stopColor="#091728" />
            <stop offset="100%" stopColor="#030811" />
          </linearGradient>
          <radialGradient id="orpheusSonar" cx="64%" cy="46%" r="42%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="60%" stopColor="#0e7490" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#030811" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="260" fill="url(#orpheusAbyss)" />
        <rect width="800" height="260" fill="url(#orpheusSonar)" />
        {/* Meridian chronometer arc */}
        <circle cx="512" cy="118" r="76" fill="none" stroke="#38bdf8" strokeWidth="1" opacity="0.22" strokeDasharray="4 6" />
        <circle cx="512" cy="118" r="108" fill="none" stroke="#7dd3fc" strokeWidth="0.7" opacity="0.14" />
        {/* Ocean liner silhouette */}
        <path
          d="M90 198 L138 158 L280 158 L296 128 L460 128 L474 146 L590 146 L630 166 L678 166 L705 198 Z"
          fill="#060c17"
        />
        <rect x="332" y="102" width="16" height="26" fill="#0b1526" />
        <rect x="394" y="102" width="16" height="26" fill="#0b1526" />
        <g fill="#7dd3fc" opacity="0.65">
          {[312, 344, 376, 408, 440, 488, 520, 552].map((x) => (
            <circle key={x} cx={x} cy="168" r="2.2" />
          ))}
        </g>
        <rect x="0" y="198" width="800" height="62" fill="#040812" />
        <path d="M0 206 Q 120 198 240 206 T 480 206 T 720 206 T 800 206" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.24" />
      </svg>
    );
  }

  // Classic gothic manor
  return (
    <svg
      data-scene-theme={theme}
      viewBox="0 0 800 260"
      preserveAspectRatio="xMidYMid slice"
      className={`w-full h-full block ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="manorSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#090c14" />
          <stop offset="65%" stopColor="#141926" />
          <stop offset="100%" stopColor="#1e1a1b" />
        </linearGradient>
        <radialGradient id="manorCandle" cx="66%" cy="56%" r="36%">
          <stop offset="0%" stopColor="#e2ab53" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#e2ab53" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="260" fill="url(#manorSky)" />
      <rect width="800" height="260" fill="url(#manorCandle)" />
      <circle cx="170" cy="60" r="22" fill="#e2e8f0" opacity="0.58" />
      {/* Gothic manor silhouette */}
      <path
        d="M0 260 L0 195 L380 195 L420 132 L465 132 L465 92 L515 58 L565 92 L565 120 L620 82 L675 120 L675 142 L725 142 L755 195 L800 195 L800 260 Z"
        fill="#090b11"
      />
      {/* Warm candlelit windows */}
      <g fill="#f59e0b" opacity="0.78">
        <rect x="506" y="108" width="18" height="28" rx="9" />
        <rect x="612" y="128" width="16" height="24" rx="2" />
        <rect x="638" y="128" width="16" height="24" rx="2" />
        <rect x="506" y="156" width="18" height="26" rx="2" />
      </g>
      <path d="M0 260 L0 215 Q 250 192 520 218 T 800 206 L800 260 Z" fill="#07090e" />
    </svg>
  );
}
