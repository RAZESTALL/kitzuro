import { useState } from "react";

export type RadialItem = {
  key: string;
  label: string;
  percent: number;
  status: "ok" | "warn" | "bad";
  text: string;
  color: string;
  detail: string;
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export default function RadialMenu({
  items,
  c,
  centerLabel,
  centerScore,
  centerColor,
}: {
  items: RadialItem[];
  c: any;
  centerLabel: string;
  centerScore: number;
  centerColor: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  const size = 620;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 280;
  const innerR = 130;
  const anglePer = 360 / items.length;

  const selected = items.find((i) => i.key === (active || hovered)) || null;

  const toneColor = (status: string) =>
    status === "ok" ? c.green : status === "warn" ? c.amber : c.danger;

  const ringOuter = outerR + 26;
  const ringInner = outerR + 14;
  const ringTicks = outerR + 18;
  const ticks = Array.from({ length: 96 });

  const progressR = innerR - 18;
  const circumference = 2 * Math.PI * progressR;
  const dash = (centerScore / 100) * circumference;

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <style>{`
        @keyframes centerPulse {
          0%, 100% { opacity: 0.85; }
          50% { opacity: 1; }
        }
        @keyframes tickGlow {
          0%, 100% { opacity: 0.25; }
          50% { opacity: 0.7; }
        }
      `}</style>

      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: "block" }}>
        <circle cx={cx} cy={cy} r={ringOuter} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={ringInner} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

        {ticks.map((_, i) => {
          const angle = i * (360 / ticks.length);
          const isMajor = i % 8 === 0;
          const p1 = polarToCartesian(cx, cy, ringTicks - 3, angle);
          const p2 = polarToCartesian(cx, cy, ringTicks + (isMajor ? 10 : 4), angle);
          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={isMajor ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.10)"}
              strokeWidth={isMajor ? 1.5 : 1}
              style={isMajor ? { animation: "tickGlow 4s ease-in-out infinite", animationDelay: `${(i % 8) * 0.2}s` } : undefined}
            />
          );
        })}

        {items.map((item, idx) => {
          const start = idx * anglePer - anglePer / 2;
          const end = start + anglePer;
          const mid = start + anglePer / 2;
          const isActive = active === item.key || hovered === item.key;

          const p1 = polarToCartesian(cx, cy, outerR, start);
          const p2 = polarToCartesian(cx, cy, outerR, end);
          const p3 = polarToCartesian(cx, cy, innerR, end);
          const p4 = polarToCartesian(cx, cy, innerR, start);
          const largeArc = end - start <= 180 ? "0" : "1";
          const d = `M ${p1.x} ${p1.y} A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x} ${p4.y} Z`;

          const labelPos = polarToCartesian(cx, cy, (outerR + innerR) / 2, mid);

          return (
            <g
              key={item.key}
              onMouseEnter={() => setHovered(item.key)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => setActive(item.key)}
              style={{ cursor: "pointer" }}
            >
              <path
                d={d}
                fill={isActive ? `${item.color}55` : "rgba(255,255,255,0.03)"}
                stroke={isActive ? item.color : "rgba(255,255,255,0.08)"}
                strokeWidth={isActive ? 3 : 1}
                style={{
                  transition: "all 240ms ease",
                  filter: isActive ? `drop-shadow(0 0 22px ${item.color})` : "none",
                }}
              />

              <text
                x={labelPos.x}
                y={labelPos.y - 20}
                textAnchor="middle"
                fill={c.text}
                fontSize="20"
                fontWeight="800"
                style={{
                  pointerEvents: "none",
                  userSelect: "none",
                  textShadow: isActive ? `0 0 12px ${item.color}` : "none",
                }}
              >
                {item.label}
              </text>
              <text
                x={labelPos.x}
                y={labelPos.y + 4}
                textAnchor="middle"
                fill={isActive ? item.color : toneColor(item.status)}
                fontSize="18"
                fontWeight="800"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {item.percent.toFixed(0)}%
              </text>
              <text
                x={labelPos.x}
                y={labelPos.y + 26}
                textAnchor="middle"
                fill={isActive ? "#fff" : c.muted}
                fontSize="12"
                fontWeight="600"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {item.text}
              </text>
            </g>
          );
        })}

        <circle cx={cx} cy={cy} r={innerR - 6} fill="#0A0A0D" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <circle cx={cx} cy={cy} r={progressR} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7" />

        <circle
          cx={cx}
          cy={cy}
          r={progressR}
          fill="none"
          stroke={centerColor}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{
            filter: `drop-shadow(0 0 10px ${centerColor})`,
            transition: "stroke-dasharray 400ms ease",
            animation: "centerPulse 3s ease-in-out infinite",
          }}
        />
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          textAlign: "center",
        }}
      >
        {selected ? (
          <>
            <div style={{ fontSize: 13, color: c.muted, textTransform: "uppercase", letterSpacing: 1.5 }}>
              {selected.label}
            </div>
            <div style={{ fontSize: 46, fontWeight: 800, color: toneColor(selected.status), lineHeight: 1.05 }}>
              {selected.percent.toFixed(0)}%
            </div>
            <div style={{ fontSize: 14, color: c.muted, marginTop: 8, lineHeight: 1.35, maxWidth: 200 }}>
              {selected.detail}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: c.muted, textTransform: "uppercase", letterSpacing: 1.5 }}>
              {centerLabel}
            </div>
            <div style={{ fontSize: 68, fontWeight: 800, color: centerColor, lineHeight: 1 }}>
              {centerScore}
            </div>
            <div style={{ fontSize: 14, color: c.muted }}>/ 100</div>
          </>
        )}
      </div>
    </div>
  );
}