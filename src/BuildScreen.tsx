import { useState, useEffect } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import partsData from "./data/parts.json";

const FALLBACK_RATE = 98;
const STORAGE_KEY = "secpc_usd_to_rub_rate";
const DAY_MS = 24 * 60 * 60 * 1000;

function useExchangeRate() {
  const [rate, setRate] = useState(FALLBACK_RATE);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);

      if (stored) {
        const parsed = JSON.parse(stored);

        if (Date.now() - parsed.timestamp < DAY_MS) {
          setRate(parsed.rate);
          return;
        }
      }
    } catch (e) {
      console.warn("Ошибка чтения кэша курса", e);
    }

    fetch("https://open.er-api.com/v6/latest/USD")
      .then((res) => res.json())
      .then((data) => {
        if (data?.rates?.RUB) {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
              rate: data.rates.RUB,
              timestamp: Date.now(),
            })
          );

          setRate(data.rates.RUB);
        }
      })
      .catch(() => console.warn("Не удалось обновить курс"));
  }, []);

  return rate;
}

type PartModel = {
  id: string;
  name: string;
  vendor?: string;
  model?: string;
  svg: string;

  price_usd?: number;
  price_rub?: number;

  socket?: string;
  ram_type?: string;
  form_factor?: string;
  supported_ff?: string[];

  tdp_w?: number;
  vram_gb?: number;
  wattage_w?: number;

  length_mm?: number;
  max_gpu_length?: number;
};

type Category = {
  id: string;
  title: string;
  color: string;
  models: PartModel[];
};

const palette = {
  bg: "#060607",
  panel: "#0D0D10",
  card: "#121216",
  border: "rgba(255,255,255,0.06)",
  text: "#F2F3F5",
  muted: "rgba(242,243,245,0.52)",
  pink: "#FF2E88",
  pinkSoft: "rgba(255,46,136,0.16)",
  violet: "#9B5CFF",
  amber: "#F5A524",
  green: "#22C55E",
  blue: "#38BDF8",
  red: "#EF4444",
  yellow: "#F59E0B",
};

const categories = partsData.categories as Category[];

function priceRub(m: PartModel, rate: number): number | null {
  if (m.price_rub != null) return m.price_rub;
  if (m.price_usd != null) return Math.round(m.price_usd * rate);
  return null;
}

const fmtRub = (n: number | null) =>
  n == null ? "—" : n.toLocaleString("ru-RU") + " ₽";

function PartSvg({
  svg,
  color,
  size = 80,
}: {
  svg: string;
  color: string;
  size?: number;
}) {
  const s = color;
  const scale = size / 80;

  switch (svg) {
    case "gpu-2fan":
      return (
        <svg
          width={160 * scale}
          height={70 * scale}
          viewBox="0 0 160 70"
          fill="none"
        >
          <rect x="6" y="8" width="148" height="52" rx="6" stroke={s} strokeWidth="3" />
          <circle cx="45" cy="34" r="14" stroke={s} strokeWidth="3" />
          <circle cx="115" cy="34" r="14" stroke={s} strokeWidth="3" />
        </svg>
      );

    case "gpu-3fan":
      return (
        <svg
          width={180 * scale}
          height={70 * scale}
          viewBox="0 0 180 70"
          fill="none"
        >
          <rect x="6" y="8" width="168" height="52" rx="6" stroke={s} strokeWidth="3" />
          <circle cx="40" cy="34" r="12" stroke={s} strokeWidth="3" />
          <circle cx="90" cy="34" r="12" stroke={s} strokeWidth="3" />
          <circle cx="140" cy="34" r="12" stroke={s} strokeWidth="3" />
        </svg>
      );

    case "cpu-intel":
    case "cpu-amd":
      return (
        <svg
          width={70 * scale}
          height={70 * scale}
          viewBox="0 0 70 70"
          fill="none"
        >
          <rect x="10" y="10" width="50" height="50" rx="6" stroke={s} strokeWidth="3" />
          <rect x="24" y="24" width="22" height="22" rx="3" stroke={s} strokeWidth="3" />
        </svg>
      );

    case "mb-atx":
    case "mb-eatx":
      return (
        <svg
          width={110 * scale}
          height={90 * scale}
          viewBox="0 0 110 90"
          fill="none"
        >
          <rect x="6" y="6" width="98" height="78" rx="6" stroke={s} strokeWidth="3" />
          <rect x="20" y="20" width="24" height="24" stroke={s} strokeWidth="2" />
          <rect x="60" y="20" width="34" height="12" stroke={s} strokeWidth="2" />
          <rect x="20" y="56" width="40" height="12" stroke={s} strokeWidth="2" />
        </svg>
      );

    case "ram-2":
    case "ram-4":
      return (
        <svg
          width={90 * scale}
          height={50 * scale}
          viewBox="0 0 90 50"
          fill="none"
        >
          <rect x="6" y="10" width="78" height="22" rx="3" stroke={s} strokeWidth="3" />
          <rect x="14" y="38" width="62" height="6" rx="2" stroke={s} strokeWidth="2" />
        </svg>
      );

    case "ssd-m2":
      return (
        <svg
          width={110 * scale}
          height={36 * scale}
          viewBox="0 0 110 36"
          fill="none"
        >
          <rect x="4" y="8" width="102" height="20" rx="4" stroke={s} strokeWidth="3" />
        </svg>
      );

    case "hdd":
      return (
        <svg
          width={90 * scale}
          height={70 * scale}
          viewBox="0 0 90 70"
          fill="none"
        >
          <rect x="6" y="6" width="78" height="58" rx="6" stroke={s} strokeWidth="3" />
          <circle cx="45" cy="35" r="18" stroke={s} strokeWidth="2" />
        </svg>
      );

    case "psu-standard":
      return (
        <svg
          width={100 * scale}
          height={70 * scale}
          viewBox="0 0 100 70"
          fill="none"
        >
          <rect x="6" y="8" width="88" height="54" rx="6" stroke={s} strokeWidth="3" />
          <circle cx="30" cy="35" r="12" stroke={s} strokeWidth="2" />
        </svg>
      );

    case "case-mid":
      return (
        <svg
          width={90 * scale}
          height={120 * scale}
          viewBox="0 0 90 120"
          fill="none"
        >
          <rect x="10" y="8" width="70" height="104" rx="8" stroke={s} strokeWidth="3" />
        </svg>
      );

    default:
      return (
        <svg
          width={90 * scale}
          height={70 * scale}
          viewBox="0 0 90 70"
          fill="none"
        >
          <rect x="6" y="6" width="78" height="58" rx="6" stroke={s} strokeWidth="3" />
        </svg>
      );
  }
}

type CompatIssue = {
  severity: "error" | "warning";
  message: string;
  pair: [string, string];
};

function checkCompatibility(
  selected: Record<string, PartModel | null>
): CompatIssue[] {
  const issues: CompatIssue[] = [];

  const cpu = selected.cpu;
  const mb = selected.motherboard;
  const ram = selected.ram;
  const gpu = selected.gpu;
  const psu = selected.psu;
  const casePart = selected.case;

  // CPU ↔ Материнская плата
  if (cpu && mb && cpu.socket && mb.socket) {
    if (
      cpu.socket !== "Unknown" &&
      mb.socket !== "Unknown" &&
      cpu.socket !== mb.socket
    ) {
      issues.push({
        severity: "error",
        message: `Сокет CPU (${cpu.socket}) ≠ сокет платы (${mb.socket})`,
        pair: ["cpu", "motherboard"],
      });
    }
  }

  // RAM ↔ Материнская плата
  if (ram && mb && ram.ram_type && mb.ram_type) {
    if (
      ram.ram_type !== "Unknown" &&
      mb.ram_type !== "Unknown" &&
      ram.ram_type !== mb.ram_type
    ) {
      issues.push({
        severity: "error",
        message: `Память ${ram.ram_type} не подходит к плате ${mb.ram_type}`,
        pair: ["ram", "motherboard"],
      });
    }
  }

  // GPU ↔ Корпус
  if (
    gpu &&
    casePart &&
    casePart.max_gpu_length != null &&
    gpu.length_mm != null
  ) {
    if (gpu.length_mm > casePart.max_gpu_length) {
      issues.push({
        severity: "error",
        message: `GPU (${gpu.length_mm} мм) не влезет в корпус (макс. ${casePart.max_gpu_length} мм)`,
        pair: ["gpu", "case"],
      });
    }
  }

  // Материнская плата ↔ Корпус
  if (
    mb &&
    casePart &&
    mb.form_factor &&
    casePart.supported_ff
  ) {
    if (
      mb.form_factor !== "Unknown" &&
      !casePart.supported_ff.includes(mb.form_factor)
    ) {
      issues.push({
        severity: "error",
        message: `Плата ${mb.form_factor} не поддерживается корпусом`,
        pair: ["motherboard", "case"],
      });
    }
  }

  // БП ↔ Суммарное энергопотребление
  if (psu && psu.wattage_w) {
    let totalTdp = 50;

    if (cpu?.tdp_w) totalTdp += cpu.tdp_w;
    if (gpu?.tdp_w) totalTdp += gpu.tdp_w;

    const recommended = Math.ceil(totalTdp * 1.3);

    if (psu.wattage_w < totalTdp) {
      issues.push({
        severity: "error",
        message: `БП (${psu.wattage_w} Вт) слабее потребления (${totalTdp} Вт)`,
        pair: ["psu", "gpu"],
      });
    } else if (psu.wattage_w < recommended) {
      issues.push({
        severity: "warning",
        message: `БП (${psu.wattage_w} Вт) работает на пределе. Рекомендуется ${recommended} Вт`,
        pair: ["psu", "gpu"],
      });
    }
  }

  return issues;
}

function getIncompatibleIds(issues: CompatIssue[]): Set<string> {
  const ids = new Set<string>();

  issues
    .filter((i) => i.severity === "error")
    .forEach((i) => {
      ids.add(i.pair[0]);
      ids.add(i.pair[1]);
    });

  return ids;
}

function BuildSummary({
  selected,
  rate,
  budget,
  setBudget,
}: {
  selected: Record<string, PartModel | null>;
  rate: number;
  budget: number;
  setBudget: (n: number) => void;
}) {
  const totalRub = Object.values(selected).reduce(
    (s, p) => s + (p ? priceRub(p, rate) || 0 : 0),
    0
  );

  let totalTdp = 50;

  if (selected.cpu?.tdp_w) totalTdp += selected.cpu.tdp_w;
  if (selected.gpu?.tdp_w) totalTdp += selected.gpu.tdp_w;

  const warnings = checkCompatibility(selected);
  const overBudget = budget > 0 && totalRub > budget;
  const neon =
    warnings.length > 0
      ? palette.yellow
      : overBudget
        ? palette.red
        : palette.green;

  const pct =
    budget > 0
      ? Math.min(100, Math.round((totalRub / budget) * 100))
      : 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        minWidth: 300,
        padding: "10px 0",
      }}
    >
      {warnings.length > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {warnings.map((w, i) => (
            <div
              key={i}
              style={{
                fontSize: 15,
                color: palette.yellow,
                textShadow: "0 0 8px rgba(245,158,11,0.8)",
                fontWeight: 600,
                lineHeight: 1.3,
              }}
            >
              {w.message}
            </div>
          ))}
        </div>
      )}

      <div>
        <div
          style={{
            fontSize: 14,
            color: palette.muted,
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: "1px",
          }}
        >
          Итоговая стоимость
        </div>

        <div
          style={{
            fontSize: 48,
            fontWeight: 800,
            color: neon,
            textShadow: `0 0 10px ${neon}, 0 0 25px ${neon}, 0 0 50px ${neon}`,
            letterSpacing: "-1px",
            lineHeight: 1.1,
          }}
        >
          {totalRub.toLocaleString("ru-RU")} ₽
        </div>

        <div
          style={{
            fontSize: 12,
            color: palette.muted,
            marginTop: 4,
          }}
        >
          ≈ ${(totalRub / rate).toFixed(0)} · курс {rate.toFixed(2)}
        </div>
      </div>

      <div
        style={{
          borderTop: `1px solid ${palette.border}`,
          paddingTop: 14,
        }}
      >
        <div
          style={{
            fontSize: 14,
            color: palette.muted,
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: "1px",
          }}
        >
          Бюджет сборки
        </div>

        <input
          type="number"
          min={0}
          step={1000}
          placeholder="напр. 120000"
          value={budget || ""}
          onChange={(e) => setBudget(Number(e.target.value) || 0)}
          style={{
            width: "100%",
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${palette.border}`,
            borderRadius: 8,
            padding: "8px 10px",
            color: palette.text,
            outline: "none",
            fontSize: 14,
            boxSizing: "border-box",
          }}
        />

        {budget > 0 && (
          <>
            <div
              style={{
                height: 6,
                borderRadius: 99,
                background: "rgba(255,255,255,0.08)",
                marginTop: 10,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${pct}%`,
                  background: overBudget ? palette.red : palette.green,
                  boxShadow: `0 0 12px ${overBudget ? palette.red : palette.green}`,
                  transition: "width 260ms ease",
                }}
              />
            </div>

            <div
              style={{
                fontSize: 13,
                marginTop: 6,
                color: overBudget ? palette.red : palette.muted,
              }}
            >
              {overBudget
                ? `Превышение на ${(totalRub - budget).toLocaleString("ru-RU")} ₽`
                : `Остаток ${(budget - totalRub).toLocaleString("ru-RU")} ₽`}
            </div>
          </>
        )}
      </div>

      <div
        style={{
          borderTop: `1px solid ${palette.border}`,
          paddingTop: 14,
        }}
      >
        <div
          style={{
            fontSize: 14,
            color: palette.muted,
            marginBottom: 6,
            textTransform: "uppercase",
            letterSpacing: "1px",
          }}
        >
          Энергопотребление
        </div>

        <div
          style={{
            fontSize: 36,
            fontWeight: 700,
            color: palette.text,
            textShadow: "0 0 10px rgba(255,255,255,0.5)",
          }}
        >
          {totalTdp} Вт
        </div>

        {selected.psu?.wattage_w && (
          <div
            style={{
              fontSize: 14,
              color: palette.muted,
              marginTop: 8,
            }}
          >
            Загрузка БП:{" "}
            <span
              style={{
                color:
                  totalTdp > selected.psu.wattage_w * 0.8
                    ? palette.red
                    : palette.green,
                textShadow: `0 0 8px ${
                  totalTdp > selected.psu.wattage_w * 0.8
                    ? "rgba(239,68,68,0.8)"
                    : "rgba(34,197,94,0.8)"
                }`,
                fontWeight: 700,
              }}
            >
              {Math.round(
                (totalTdp / selected.psu.wattage_w) * 100
              )}
              %
            </span>{" "}
            от {selected.psu.wattage_w} Вт
          </div>
        )}
      </div>
    </div>
  );
}

const CATEGORY_ORDER = [
  "cpu",
  "gpu",
  "motherboard",
  "ram",
  "storage",
  "psu",
  "case",
];

const ICON_MAP: Record<string, string> = {
  cpu: "/icons/processor.svg",
  gpu: "/icons/videocart.svg",
  motherboard: "/icons/motherboard.svg",
  ram: "/icons/operativ.svg",
  storage: "/icons/nakopitel.svg",
  psu: "/icons/blockp.svg",
  case: "/icons/pc.svg",
};

function CompatibilityPanel({
  selected,
}: {
  selected: Record<string, PartModel | null>;
}) {
  const issues = checkCompatibility(selected);
  const hasErrors = issues.some((i) => i.severity === "error");
  const hasWarnings = issues.some((i) => i.severity === "warning");

  const checks = [
    {
      label: "CPU ↔ Материнская плата",
      ids: ["cpu", "motherboard"] as [string, string],
      ok: !issues.some(
        (i) =>
          i.pair[0] === "cpu" &&
          i.pair[1] === "motherboard"
      ),
      detail:
        selected.cpu?.socket && selected.motherboard?.socket
          ? `${selected.cpu.socket} / ${selected.motherboard.socket}`
          : null,
    },
    {
      label: "RAM ↔ Материнская плата",
      ids: ["ram", "motherboard"] as [string, string],
      ok: !issues.some(
        (i) =>
          i.pair[0] === "ram" &&
          i.pair[1] === "motherboard"
      ),
      detail:
        selected.ram?.ram_type &&
        selected.motherboard?.ram_type
          ? `${selected.ram.ram_type} / ${selected.motherboard.ram_type}`
          : null,
    },
    {
      label: "GPU ↔ Корпус",
      ids: ["gpu", "case"] as [string, string],
      ok: !issues.some(
        (i) =>
          i.pair[0] === "gpu" &&
          i.pair[1] === "case"
      ),
      detail:
        selected.gpu?.length_mm != null &&
        selected.case?.max_gpu_length != null
          ? `${selected.gpu.length_mm} мм / макс. ${selected.case.max_gpu_length} мм`
          : null,
    },
    {
      label: "Мат. плата ↔ Корпус",
      ids: ["motherboard", "case"] as [string, string],
      ok: !issues.some(
        (i) =>
          i.pair[0] === "motherboard" &&
          i.pair[1] === "case"
      ),
      detail:
        selected.motherboard?.form_factor &&
        selected.case?.supported_ff
          ? `${selected.motherboard.form_factor} / [${selected.case.supported_ff.join(", ")}]`
          : null,
    },
    {
      label: "БП ↔ Потребление",
      ids: ["psu", "gpu"] as [string, string],
      ok: !issues.some((i) => i.pair.includes("psu")),
      detail: (() => {
        if (!selected.psu) return null;

        let tdp = 50;

        if (selected.cpu?.tdp_w) tdp += selected.cpu.tdp_w;
        if (selected.gpu?.tdp_w) tdp += selected.gpu.tdp_w;

        return `${tdp} Вт потребление / ${selected.psu.wattage_w} Вт БП`;
      })(),
    },
  ];

  const statusColor = (
    ok: boolean,
    ids: [string, string]
  ) => {
    const hasMissing = ids.some((id) => !selected[id]);

    if (hasMissing) return palette.muted;

    return ok ? palette.green : palette.red;
  };

  const statusIcon = (
    ok: boolean,
    ids: [string, string]
  ) => {
    const hasMissing = ids.some((id) => !selected[id]);

    if (hasMissing) return "○";

    return ok ? "✓" : "✗";
  };

  return (
    <div
      style={{
        background: palette.card,
        border: `1px solid ${
          hasErrors
            ? palette.red
            : hasWarnings
              ? palette.yellow
              : palette.green
        }40`,
        borderRadius: 16,
        padding: 16,
        boxShadow: hasErrors
          ? `0 0 20px ${palette.red}20`
          : "none",
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: palette.text,
          marginBottom: 12,
          textTransform: "uppercase",
          letterSpacing: "1px",
        }}
      >
        Совместимость
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        {checks.map((check) => (
          <div
            key={check.label}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 10px",
              background: "rgba(255,255,255,0.03)",
              borderRadius: 8,
              border: `1px solid ${statusColor(check.ok, check.ids)}30`,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  color: statusColor(check.ok, check.ids),
                  textShadow: `0 0 8px ${statusColor(check.ok, check.ids)}`,
                }}
              >
                {statusIcon(check.ok, check.ids)}
              </span>

              <span
                style={{
                  fontSize: 13,
                  color: palette.text,
                }}
              >
                {check.label}
              </span>
            </div>

            {check.detail && (
              <span
                style={{
                  fontSize: 11,
                  color: palette.muted,
                }}
              >
                {check.detail}
              </span>
            )}
          </div>
        ))}
      </div>

      {issues.length > 0 && (
        <div
          style={{
            marginTop: 12,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {issues.map((issue, i) => (
            <div
              key={i}
              style={{
                fontSize: 12,
                color:
                  issue.severity === "error"
                    ? palette.red
                    : palette.yellow,
                textShadow: `0 0 6px ${
                  issue.severity === "error"
                    ? "rgba(239,68,68,0.5)"
                    : "rgba(245,158,11,0.5)"
                }`,
                lineHeight: 1.3,
              }}
            >
              {issue.severity === "error" ? "❌" : "⚠️"}{" "}
              {issue.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BuildVisualizer({
  selected,
  incompatibleIds,
}: {
  selected: Record<string, PartModel | null>;
  incompatibleIds: Set<string>;
}) {
  const ordered = CATEGORY_ORDER
    .map((id) => categories.find((cat) => cat.id === id))
    .filter(Boolean) as Category[];

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-end",
        gap: 32,
        flexWrap: "wrap",
        padding: "32px 0",
      }}
    >
      {ordered.map((cat) => {
        const sel = selected[cat.id];
        const isOn = !!sel;
        const isIncompatible = incompatibleIds.has(cat.id);
        const color = isIncompatible ? palette.red : cat.color;
        const iconSrc = ICON_MAP[cat.id];

        return (
          <div
            key={cat.id}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              width: 160,
              transition:
                "all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)",
              transform: isOn
                ? "translateY(-16px) scale(1.2)"
                : "translateY(0) scale(0.85)",
              opacity: isOn ? 1 : 0.35,
            }}
          >
            {iconSrc && (
              <img
                src={iconSrc}
                alt={cat.title}
                style={{
                  width: 140,
                  height: 140,
                  objectFit: "contain",
                  transition: "all 0.4s ease",
                  filter: isIncompatible
                    ? `drop-shadow(0 0 15px ${palette.red}) drop-shadow(0 0 30px ${palette.red}90) drop-shadow(0 0 45px ${palette.red}50)`
                    : isOn
                      ? `drop-shadow(0 0 15px ${color}) drop-shadow(0 0 30px ${color}90) drop-shadow(0 0 45px ${color}50)`
                      : "grayscale(100%) brightness(0.4)",
                  animation: isIncompatible
                    ? "pulse-red 1.5s ease-in-out infinite"
                    : "none",
                }}
              />
            )}

            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "1px",
                color: isIncompatible
                  ? palette.red
                  : isOn
                    ? color
                    : palette.muted,
                textShadow: isIncompatible
                  ? `0 0 10px ${palette.red}`
                  : isOn
                    ? `0 0 10px ${color}`
                    : "none",
                transition: "all 0.3s ease",
                textAlign: "center",
              }}
            >
              {isIncompatible ? "⚠ " : ""}
              {cat.title}
            </span>

            <span
              style={{
                fontSize: 11,
                color: isOn ? palette.text : "transparent",
                textAlign: "center",
                maxWidth: 160,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                transition: "color 0.3s ease",
                height: 16,
              }}
            >
              {sel?.name || "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CompareModal({
  model,
  onClose,
}: {
  model: PartModel;
  onClose: () => void;
}) {
  const query = encodeURIComponent(model.name);

  const stores = [
    {
      name: "Ozon",
      color: "#005BFF",
      url: `https://www.ozon.ru/search/?text=${query}&from_global=true`,
    },
    {
      name: "DNS",
      color: "#FC8507",
      url: `https://www.dns-shop.ru/search/?q=${query}`,
    },
    {
      name: "Яндекс Маркет",
      color: "#FFCC00",
      url: `https://market.yandex.ru/search?text=${query}`,
    },
    {
      name: "AliExpress",
      color: "#FF4747",
      url: `https://aliexpress.ru/wholesale?SearchText=${query}`,
    },
  ];

  const handleOpen = async (url: string) => {
    try {
      await openUrl(url);
    } catch (err) {
      console.error("OPEN URL ERROR:", err);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.7)",
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backdropFilter: "blur(4px)",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: palette.card,
          border: `1px solid ${palette.border}`,
          borderRadius: 16,
          padding: 24,
          width: "90%",
          maxWidth: 400,
          boxShadow: "0 0 40px rgba(255,46,136,0.2)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <h3
            style={{
              margin: 0,
              color: palette.text,
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            Сравнить цены
          </h3>

          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: palette.muted,
              fontSize: 24,
              cursor: "pointer",
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            fontSize: 14,
            color: palette.muted,
            marginBottom: 20,
            lineHeight: 1.4,
          }}
        >
          Поиск по запросу:
          <br />
          <span
            style={{
              color: palette.text,
              fontWeight: 600,
            }}
          >
            {model.name}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          {stores.map((store) => (
            <button
              key={store.name}
              onClick={() => handleOpen(store.url)}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "rgba(255,255,255,0.04)",
                border: `1px solid ${palette.border}`,
                borderRadius: 10,
                padding: "12px 16px",
                cursor: "pointer",
                color: palette.text,
                transition: "all 0.2s ease",
                width: "100%",
                textAlign: "left",
                fontFamily: "inherit",
                fontSize: "inherit",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background =
                  "rgba(255,255,255,0.08)";
                e.currentTarget.style.borderColor = store.color;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background =
                  "rgba(255,255,255,0.04)";
                e.currentTarget.style.borderColor = palette.border;
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  color: store.color,
                }}
              >
                {store.name}
              </span>

              <span
                style={{
                  fontSize: 12,
                  color: palette.muted,
                }}
              >
                Найти →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ExpandedList({
  cat,
  selected,
  rate,
  onChoose,
  onClear,
  onCompare,
}: {
  cat: Category;
  selected: PartModel | null;
  rate: number;
  onChoose: (m: PartModel) => void;
  onClear: () => void;
  onCompare: () => void;
}) {
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<
    "default" | "price-asc" | "price-desc"
  >("default");

  const [range, setRange] = useState({
    min: "",
    max: "",
  });

  const min = range.min ? Number(range.min) : -Infinity;
  const max = range.max ? Number(range.max) : Infinity;

  let list = cat.models.filter((m) => {
    if (query) {
      const s =
        `${m.name} ${m.vendor || ""} ${m.model || ""} ${m.socket || ""} ${m.ram_type || ""} ${m.vram_gb || ""}`.toLowerCase();

      if (!s.includes(query.toLowerCase())) return false;
    }

    const pr = priceRub(m, rate);

    if (pr == null) return true;

    return pr >= min && pr <= max;
  });

  if (sortMode !== "default") {
    list = [...list].sort((a, b) => {
      const pa = priceRub(a, rate);
      const pb = priceRub(b, rate);

      if (pa == null && pb == null) return 0;
      if (pa == null) return 1;
      if (pb == null) return -1;

      return sortMode === "price-asc"
        ? pa - pb
        : pb - pa;
    });
  }

  list = list.slice(0, 60);

  return (
    <div
      style={{
        marginTop: 16,
        background: palette.card,
        border: `1px solid ${cat.color}40`,
        borderRadius: 16,
        padding: 16,
        animation: "slideIn 0.3s ease",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: 0,
          }}
        >
          <div
            style={{
              fontSize: 13,
              color: palette.muted,
              marginBottom: 4,
            }}
          >
            {cat.title}
          </div>

          {selected ? (
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: cat.color,
                textShadow: `0 0 10px ${cat.color}`,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {selected.name}
            </div>
          ) : (
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: palette.muted,
              }}
            >
              Не выбрано
            </div>
          )}
        </div>

        {selected && (
          <div
            style={{
              display: "flex",
              gap: 8,
              flexShrink: 0,
            }}
          >
            <button
              onClick={onClear}
              style={{
                background: "rgba(239,68,68,0.1)",
                color: palette.red,
                border: "1px solid rgba(239,68,68,0.3)",
                borderRadius: 8,
                padding: "6px 12px",
                fontSize: 12,
                cursor: "pointer",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Убрать
            </button>

            <button
              onClick={onCompare}
              style={{
                background: "rgba(56,189,248,0.1)",
                color: palette.blue,
                border: "1px solid rgba(56,189,248,0.3)",
                borderRadius: 8,
                padding: "6px 12px",
                fontSize: 12,
                cursor: "pointer",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Сравнить цены
            </button>
          </div>
        )}
      </div>

      <input
        autoFocus
        placeholder="Поиск..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{
          width: "100%",
          background: "rgba(255,255,255,0.06)",
          border: `1px solid ${palette.border}`,
          borderRadius: 10,
          padding: "10px 14px",
          color: palette.text,
          outline: "none",
          fontSize: 14,
          marginBottom: 10,
          boxSizing: "border-box",
        }}
      />

      <div
        style={{
          display: "flex",
          gap: 6,
          marginBottom: 10,
          flexWrap: "wrap",
        }}
      >
        {(
          [
            ["default", "По имени"],
            ["price-asc", "↓ Цена"],
            ["price-desc", "↑ Цена"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setSortMode(m)}
            style={{
              flex: "1 1 auto",
              minWidth: 0,
              background:
                sortMode === m ? cat.color : "transparent",
              color:
                sortMode === m ? "#000" : palette.muted,
              border: `1px solid ${
                sortMode === m ? cat.color : palette.border
              }`,
              borderRadius: 8,
              padding: "6px 8px",
              fontSize: 11,
              cursor: "pointer",
              fontWeight: 600,
              transition: "all 0.2s ease",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          gap: 6,
          alignItems: "center",
          marginBottom: 12,
          flexWrap: "wrap",
        }}
      >
        <input
          type="number"
          placeholder="от"
          value={range.min}
          onChange={(e) =>
            setRange((p) => ({
              ...p,
              min: e.target.value,
            }))
          }
          style={{
            flex: 1,
            minWidth: 60,
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${palette.border}`,
            borderRadius: 8,
            padding: "6px 8px",
            color: palette.text,
            outline: "none",
            fontSize: 12,
          }}
        />

        <span
          style={{
            color: palette.muted,
            fontSize: 12,
          }}
        >
          —
        </span>

        <input
          type="number"
          placeholder="до"
          value={range.max}
          onChange={(e) =>
            setRange((p) => ({
              ...p,
              max: e.target.value,
            }))
          }
          style={{
            flex: 1,
            minWidth: 60,
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${palette.border}`,
            borderRadius: 8,
            padding: "6px 8px",
            color: palette.text,
            outline: "none",
            fontSize: 12,
          }}
        />

        <span
          style={{
            fontSize: 11,
            color: palette.muted,
            whiteSpace: "nowrap",
          }}
        >
          ₽
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 6,
          maxHeight: 400,
          overflowY: "auto",
        }}
      >
        {list.map((model) => {
          const pr = priceRub(model, rate);
          const isSelected = selected?.id === model.id;

          return (
            <button
              key={model.id}
              onClick={() => onChoose(model)}
              style={{
                textAlign: "left",
                background: isSelected
                  ? `${cat.color}20`
                  : "rgba(255,255,255,0.03)",
                border: `1px solid ${
                  isSelected ? cat.color : palette.border
                }`,
                borderRadius: 10,
                padding: "12px 14px",
                cursor: "pointer",
                color: palette.text,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                transition: "all 0.2s ease",
                boxShadow: isSelected
                  ? `0 0 15px ${cat.color}40`
                  : "none",
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.background =
                    "rgba(255,255,255,0.06)";
                  e.currentTarget.style.borderColor = cat.color;
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.background =
                    "rgba(255,255,255,0.03)";
                  e.currentTarget.style.borderColor =
                    palette.border;
                }
              }}
            >
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 14,
                  }}
                >
                  {model.name}
                </div>

                {(model.socket || model.vram_gb) && (
                  <div
                    style={{
                      fontSize: 11,
                      color: palette.muted,
                      marginTop: 2,
                    }}
                  >
                    {[
                      model.socket,
                      model.vram_gb &&
                        `${model.vram_gb}GB`,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </div>
                )}
              </div>

              <div
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  color:
                    pr == null ? palette.muted : palette.green,
                  whiteSpace: "nowrap",
                  textShadow:
                    pr != null
                      ? "0 0 8px rgba(34,197,94,0.4)"
                      : "none",
                }}
              >
                {fmtRub(pr)}
              </div>
            </button>
          );
        })}

        {list.length === 60 && (
          <div
            style={{
              fontSize: 11,
              color: palette.muted,
              padding: "8px 6px",
              textAlign: "center",
            }}
          >
            Показаны первые 60 — уточните поиск
          </div>
        )}

        {list.length === 0 && (
          <div
            style={{
              fontSize: 13,
              color: palette.muted,
              padding: "20px 6px",
              textAlign: "center",
            }}
          >
            Ничего не найдено
          </div>
        )}
      </div>
    </div>
  );
}

function CategoryTile({
  cat,
  selected,
  isOpen,
  onToggle,
  onClear,
  onCompare,
}: {
  cat: Category;
  selected: PartModel | null;
  isOpen: boolean;
  onToggle: () => void;
  onClear?: () => void;
  onCompare?: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  const svgKey =
    selected?.svg ||
    (cat.id === "cpu"
      ? "cpu-intel"
      : cat.id === "gpu"
        ? "gpu-2fan"
        : cat.id === "motherboard"
          ? "mb-atx"
          : cat.id === "ram"
            ? "ram-2"
            : cat.id === "storage"
              ? "ssd-m2"
              : cat.id === "psu"
                ? "psu-standard"
                : "case-mid");

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onToggle}
      style={{
        position: "relative",
        width: "100%",
        minHeight: 200,
        background: hovered
          ? `linear-gradient(135deg, ${cat.color}22 0%, ${cat.color}08 100%)`
          : "transparent",
        border: `2px solid ${
          hovered ? cat.color : "transparent"
        }`,
        borderRadius: 20,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "20px 12px 12px",
        gap: 8,
        cursor: "pointer",
        transition:
          "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
        boxShadow: hovered
          ? `0 0 30px ${cat.color}40, inset 0 0 30px ${cat.color}10`
          : "none",
        transform: hovered ? "scale(1.05)" : "scale(1)",
        overflow: "visible",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: isOpen
            ? cat.color
            : hovered
              ? cat.color
              : "rgba(255,255,255,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 18,
          fontWeight: 700,
          color:
            isOpen || hovered ? "#000" : palette.text,
          transition: "all 0.3s ease",
          boxShadow:
            isOpen || hovered
              ? `0 0 15px ${cat.color}`
              : "none",
        }}
      >
        {isOpen ? "−" : "+"}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
          flex: 1,
          justifyContent: "center",
        }}
      >
        <div
          style={{
            opacity: hovered ? 1 : 0.7,
            transition: "opacity 0.3s ease, filter 0.3s ease",
            filter: hovered
              ? `drop-shadow(0 0 10px ${cat.color})`
              : "none",
          }}
        >
          <PartSvg
            svg={svgKey}
            color={cat.color}
            size={70}
          />
        </div>

        <span
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: hovered ? cat.color : palette.text,
            textShadow: hovered
              ? `0 0 10px ${cat.color}`
              : "none",
            transition: "all 0.3s ease",
            textAlign: "center",
            padding: "0 10px",
          }}
        >
          {cat.title}
        </span>
      </div>

      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          alignItems: "center",
        }}
      >
        {selected && (
          <div
            style={{
              fontSize: 11,
              color: palette.green,
              textAlign: "center",
              fontWeight: 600,
              textShadow: "0 0 8px rgba(34,197,94,0.5)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              width: "100%",
              maxWidth: "100%",
            }}
          >
            ✓ {selected.name}
          </div>
        )}

        {selected && !isOpen && onClear && onCompare && (
          <div
            style={{
              display: "flex",
              gap: 6,
              width: "100%",
              justifyContent: "center",
            }}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              style={{
                background: "rgba(239,68,68,0.15)",
                color: palette.red,
                border: "1px solid rgba(239,68,68,0.4)",
                borderRadius: 6,
                padding: "4px 8px",
                fontSize: 10,
                cursor: "pointer",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Убрать
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onCompare();
              }}
              style={{
                background: "rgba(56,189,248,0.15)",
                color: palette.blue,
                border: "1px solid rgba(56,189,248,0.4)",
                borderRadius: 6,
                padding: "4px 8px",
                fontSize: 10,
                cursor: "pointer",
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              Сравнить
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BuildScreen({
  onBack,
}: {
  onBack: () => void;
}) {
  const rate = useExchangeRate();

  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState<
    Record<string, PartModel | null>
  >({});
  const [budget, setBudget] = useState(0);
  const [compareModal, setCompareModal] =
    useState<PartModel | null>(null);

  const selectedCount =
    Object.values(selected).filter(Boolean).length;

  const progress = Math.round(
    (selectedCount / categories.length) * 100
  );

  const choose = (catId: string, model: PartModel) => {
    setSelected((p) => ({
      ...p,
      [catId]: model,
    }));

    setExpanded(null);
  };

  const clearSlot = (catId: string) =>
    setSelected((p) => {
      const n = { ...p };
      delete n[catId];
      return n;
    });

  const issues = checkCompatibility(selected);
  const incompatibleIds = getIncompatibleIds(issues);

  return (
    <section
      style={{
        padding: 32,
        flex: 1,
        display: "flex",
        flexDirection: "column",
        gap: 24,
        position: "relative",
      }}
    >
      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes pulse-red {
          0%, 100% {
            filter:
              drop-shadow(0 0 15px #EF4444)
              drop-shadow(0 0 30px rgba(239,68,68,0.6));
          }
          50% {
            filter:
              drop-shadow(0 0 25px #EF4444)
              drop-shadow(0 0 50px rgba(239,68,68,0.9));
          }
        }

        ::-webkit-scrollbar {
          width: 6px;
        }

        ::-webkit-scrollbar-track {
          background: transparent;
        }

        ::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb:hover {
          background: rgba(255,255,255,0.2);
        }
      `}</style>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 28,
            fontWeight: 800,
            background:
              "linear-gradient(135deg, #FF2E88, #9B5CFF)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          Конструктор ПК
        </h1>

        <button
          onClick={onBack}
          style={{
            background: "rgba(255,255,255,0.06)",
            color: palette.text,
            border: `1px solid ${palette.border}`,
            borderRadius: 12,
            padding: "10px 16px",
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          ← Назад к мониторингу
        </button>
      </div>

      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 13,
            color: palette.muted,
            marginBottom: 8,
          }}
        >
          <span>Сборка</span>
          <span>{progress}%</span>
        </div>

        <div
          style={{
            height: 8,
            borderRadius: 99,
            background: "rgba(255,255,255,0.08)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${progress}%`,
              borderRadius: 99,
              background: palette.pink,
              boxShadow: `0 0 16px ${palette.pinkSoft}`,
              transition: "width 260ms ease",
            }}
          />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 28,
          flex: 1,
        }}
      >
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill, minmax(200px, 1fr))",
              gap: 16,
            }}
          >
            {categories.map((cat) => {
              const sel = selected[cat.id];
              const isOpen = expanded === cat.id;

              return (
                <div key={cat.id}>
                  <CategoryTile
                    cat={cat}
                    selected={sel}
                    isOpen={isOpen}
                    onToggle={() =>
                      setExpanded(isOpen ? null : cat.id)
                    }
                    onClear={() => clearSlot(cat.id)}
                    onCompare={() =>
                      sel && setCompareModal(sel)
                    }
                  />

                  {isOpen && (
                    <ExpandedList
                      cat={cat}
                      selected={sel}
                      rate={rate}
                      onChoose={(m) => choose(cat.id, m)}
                      onClear={() => clearSlot(cat.id)}
                      onCompare={() =>
                        sel && setCompareModal(sel)
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <BuildSummary
            selected={selected}
            rate={rate}
            budget={budget}
            setBudget={setBudget}
          />

          <CompatibilityPanel selected={selected} />
        </div>
      </div>

      <BuildVisualizer
        selected={selected}
        incompatibleIds={incompatibleIds}
      />

      {compareModal && (
        <CompareModal
          model={compareModal}
          onClose={() => setCompareModal(null)}
        />
      )}
    </section>
  );
}
