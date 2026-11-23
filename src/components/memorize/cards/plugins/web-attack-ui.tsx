/**
 * Shared handcrafted SVG device illustrations and calm, readable packet animations
 * for web-application security plugins (XSS, CSRF, SSRF).
 */

/** Smoothly eased, slow & readable animated packet pill along an SVG path. */
export function CalmWebPacket({
  path,
  dur = '4.4s',
  begin = '0s',
  staticX,
  staticY,
  label,
  fill,
  width = 86,
  reduced,
}: {
  path: string;
  dur?: string;
  begin?: string;
  staticX: number;
  staticY: number;
  label: string;
  fill: string;
  width?: number;
  reduced: boolean;
}) {
  return (
    <g transform={reduced ? `translate(${staticX}, ${staticY})` : undefined}>
      {!reduced && (
        <animateMotion
          dur={dur}
          begin={begin}
          repeatCount="indefinite"
          calcMode="spline"
          keyPoints="0;0;1;1"
          keyTimes="0;0.1;0.88;1"
          keySplines="0 0 1 1;0.42 0 0.58 1;0 0 1 1"
          path={path}
        />
      )}
      <rect
        x={-width / 2}
        y="-11"
        width={width}
        height="22"
        rx="6"
        fill={fill}
        stroke="#ffffff"
        strokeWidth="1.3"
      />
      <text x="0" y="3.3" textAnchor="middle" fill="#ffffff" fontSize="7.4" fontWeight="900">
        {label}
      </text>
    </g>
  );
}

/** Realistic Web Browser window with traffic-light dots, URL bar, page content & optional cookie/shield chip. */
export function BrowserDevice({
  x,
  y,
  url,
  title,
  sub,
  accent = '#38bdf8',
  bodyLine1,
  bodyLine2,
  danger = false,
  shieldLabel,
  cookieLabel,
}: {
  x: number;
  y: number;
  url: string;
  title: string;
  sub?: string;
  accent?: string;
  bodyLine1?: string;
  bodyLine2?: string;
  danger?: boolean;
  shieldLabel?: string;
  cookieLabel?: string;
}) {
  const stroke = danger ? '#f43f5e' : accent;
  return (
    <g transform={`translate(${x - 62}, ${y - 40})`}>
      {/* Browser chrome frame */}
      <rect x="0" y="0" width="124" height="74" rx="7" fill="#0f172a" stroke={stroke} strokeWidth="1.7" />
      {/* Top tab/URL bar */}
      <rect x="0" y="0" width="124" height="17" rx="7" fill="#1e293b" />
      <rect x="0" y="10" width="124" height="7" fill="#1e293b" />
      <circle cx="9" cy="8.5" r="2.2" fill="#f43f5e" />
      <circle cx="16" cy="8.5" r="2.2" fill="#f59e0b" />
      <circle cx="23" cy="8.5" r="2.2" fill="#10b981" />
      {/* Address pill */}
      <rect x="30" y="4" width="88" height="9.5" rx="4" fill="#020617" />
      <text x="74" y="11" textAnchor="middle" fill="#cbd5e1" fontSize="6.4" fontFamily="monospace" fontWeight="700">
        {url}
      </text>

      {/* Viewport */}
      <rect x="5" y="21" width="114" height="48" rx="3.5" fill={danger ? '#3b0712' : '#111827'} />
      {bodyLine1 && (
        <text
          x="62"
          y="36"
          textAnchor="middle"
          fill={danger ? '#fda4af' : '#e2e8f0'}
          fontSize="7.4"
          fontFamily="monospace"
          fontWeight="800"
        >
          {bodyLine1}
        </text>
      )}
      {bodyLine2 && (
        <text
          x="62"
          y="49"
          textAnchor="middle"
          fill={danger ? '#fde047' : '#94a3b8'}
          fontSize="6.8"
          fontWeight="700"
        >
          {bodyLine2}
        </text>
      )}

      {/* Optional cookie jar pill inside bottom of viewport */}
      {cookieLabel && (
        <g transform="translate(12, 54)">
          <rect x="0" y="0" width="100" height="12" rx="4" fill="#0f172a" stroke="#f59e0b" strokeWidth="0.9" />
          <text x="50" y="8.5" textAnchor="middle" fill="#fde68a" fontSize="6.4" fontWeight="800">
            {cookieLabel}
          </text>
        </g>
      )}

      {/* Optional shield badge at top right */}
      {shieldLabel && (
        <g transform="translate(56, -12)">
          <rect x="0" y="0" width="72" height="16" rx="8" fill="#059669" stroke="#a7f3d0" strokeWidth="1.1" />
          <text x="36" y="10.8" textAnchor="middle" fill="#ffffff" fontSize="6.7" fontWeight="900">
            {shieldLabel}
          </text>
        </g>
      )}

      {/* Caption below browser */}
      <text x="62" y="87" textAnchor="middle" fill="#f8fafc" fontSize="8.6" fontWeight="900">
        {title}
      </text>
      {sub && (
        <text x="62" y="97.5" textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontWeight="600">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Realistic 3-bay Web / Application Server Tower. */
export function WebServerDevice({
  x,
  y,
  label,
  sub,
  accent = '#8b5cf6',
  statusColor = '#22c55e',
  badge,
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  accent?: string;
  statusColor?: string;
  badge?: { text: string; fill: string };
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(-30, -34)">
        <rect x="0" y="0" width="60" height="66" rx="6" fill="#1e293b" stroke={accent} strokeWidth="1.7" />
        {[7, 25, 43].map((by, idx) => (
          <g key={by} transform={`translate(6, ${by})`}>
            <rect x="0" y="0" width="48" height="13" rx="2.5" fill="#0f172a" stroke="#334155" strokeWidth="0.9" />
            <circle cx="7" cy="6.5" r="2" fill={idx === 0 ? statusColor : accent} />
            <line x1="14" y1="5" x2="42" y2="5" stroke="#475569" strokeWidth="1.3" />
            <line x1="14" y1="8.5" x2="34" y2="8.5" stroke="#334155" strokeWidth="1.1" />
          </g>
        ))}
        {badge && (
          <g transform="translate(-14, -14)">
            <rect x="0" y="0" width="88" height="16" rx="8" fill={badge.fill} stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
            <text x="44" y="10.8" textAnchor="middle" fill="#ffffff" fontSize="6.7" fontWeight="900">
              {badge.text}
            </text>
          </g>
        )}
      </g>
      <text x="0" y="45" textAnchor="middle" fill="#f8fafc" fontSize="8.6" fontWeight="900">
        {label}
      </text>
      {sub && (
        <text x="0" y="55.5" textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontWeight="600">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Realistic Attacker Terminal Laptop silhouette. */
export function AttackerDevice({
  x,
  y,
  label = 'ATTACKER',
  sub = 'evil.com',
  screenText = 'EXPLOIT',
}: {
  x: number;
  y: number;
  label?: string;
  sub?: string;
  screenText?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(-34, -26)">
        <rect x="6" y="0" width="56" height="36" rx="4" fill="#0f172a" stroke="#f43f5e" strokeWidth="1.7" />
        <rect x="10" y="4" width="48" height="28" rx="2" fill="#3b0712" />
        <text x="14" y="13" fill="#fda4af" fontSize="6.4" fontFamily="monospace" fontWeight="800">
          &gt;_
        </text>
        <text x="34" y="25" textAnchor="middle" fill="#fecdd3" fontSize="7" fontFamily="monospace" fontWeight="900">
          {screenText}
        </text>
        <polygon points="0,37 68,37 63,43 5,43" fill="#475569" stroke="#f43f5e" strokeOpacity="0.5" strokeWidth="0.8" />
      </g>
      <text x="0" y="30" textAnchor="middle" fill="#fda4af" fontSize="8.6" fontWeight="900">
        {label}
      </text>
      <text x="0" y="40.5" textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontWeight="600">
        {sub}
      </text>
    </g>
  );
}

/** Stacked 3D Database Cylinder (for Stored XSS / Backend DB). */
export function DatabaseDevice({
  x,
  y,
  label,
  sub,
  accent = '#f59e0b',
}: {
  x: number;
  y: number;
  label: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g transform="translate(-24, -24)">
        <path d="M0 10 L0 38 C0 43 48 43 48 38 L48 10 Z" fill="#1e293b" stroke={accent} strokeWidth="1.5" />
        <ellipse cx="24" cy="10" rx="24" ry="7" fill="#334155" stroke={accent} strokeWidth="1.5" />
        <path d="M0 20 C0 25 48 25 48 20" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1.1" />
        <path d="M0 30 C0 35 48 35 48 30" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1.1" />
      </g>
      <text x="0" y="33" textAnchor="middle" fill="#f8fafc" fontSize="8.2" fontWeight="900">
        {label}
      </text>
      {sub && (
        <text x="0" y="43" textAnchor="middle" fill="#94a3b8" fontSize="7" fontWeight="600">
          {sub}
        </text>
      )}
    </g>
  );
}

/** Internal Cloud Metadata / Private Vault box (for SSRF). */
export function InternalVaultDevice({
  x,
  y,
  title,
  ip,
  sub,
  compromised = false,
}: {
  x: number;
  y: number;
  title: string;
  ip: string;
  sub: string;
  compromised?: boolean;
}) {
  return (
    <g transform={`translate(${x - 58}, ${y - 28})`}>
      <rect
        x="0"
        y="0"
        width="116"
        height="54"
        rx="8"
        fill={compromised ? '#4c0519' : '#0f172a'}
        stroke={compromised ? '#f43f5e' : '#f59e0b'}
        strokeWidth="1.6"
      />
      <rect x="6" y="6" width="104" height="13" rx="3" fill={compromised ? '#881337' : '#1e293b'} />
      <text x="58" y="15" textAnchor="middle" fill="#fde68a" fontSize="7" fontFamily="monospace" fontWeight="900">
        {ip}
      </text>
      <text x="58" y="32" textAnchor="middle" fill="#f8fafc" fontSize="8.2" fontWeight="900">
        {title}
      </text>
      <text x="58" y="45" textAnchor="middle" fill={compromised ? '#fda4af' : '#94a3b8'} fontSize="6.9" fontWeight="700">
        {sub}
      </text>
    </g>
  );
}
