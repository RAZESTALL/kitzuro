import { useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import RadialMenu, { RadialItem } from "./RadialMenu";

type Stats = {
  cpu_temp: number;
  cpu_usage: number;
  ram_usage: number;
  gpu_temp: number;
  gpu_load: number;
  disk_temp: number;
};

type Hardware = {
  cpu_name?: string;
  gpu_name?: string;
  motherboard_name?: string;
  ram_total_gb?: number;
};

type NetworkStats = {
  ping_ms: number | null;
  down_mbps: number;
  up_mbps: number;
};

type NetProc = { pid: number; name: string; sockets: number; protocols: string[] };
type TopProc = { pid: number; name: string; cpu: number; mem_mb: number };

type DeviceSpecs = {
  device_name: string;
  cpu: string;
  ram: string;
  device_id: string;
  product_id: string;
  system_type: string;
};

type BottleneckStatus = "ok" | "warn" | "bad";
type Tone = "ok" | "warn" | "bad";

type Bottleneck = {
  key: string;
  label: string;
  status: BottleneckStatus;
  text: string;
  percent: number;
  color: string;
  detail: string;
};

type Rec = {
  icon: string;
  title: string;
  desc: string;
  tone: Tone;
};

type FnKey = "overview" | "score" | "temps" | "network" | "processes";

function LiquidGlow() {
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: "-10px",
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
        background: "#000",
      }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 600 700"
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Красные нити */}
        <path d="M 500 50 C 520 150, 480 250, 510 350 C 540 450, 490 550, 520 650" stroke="#ff2d4d" strokeWidth="1.5" fill="none" filter="url(#glow)" opacity="0.8" />
        <path d="M 480 100 C 460 200, 500 300, 470 400 C 440 500, 490 600, 460 680" stroke="#ff2d4d" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.6" />
        <path d="M 520 20 C 540 120, 500 220, 530 320" stroke="#ff4d6d" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.7" />

        {/* Синие нити */}
        <path d="M 100 100 C 80 200, 120 300, 90 400 C 60 500, 110 600, 80 700" stroke="#1e6bff" strokeWidth="1.5" fill="none" filter="url(#glow)" opacity="0.8" />
        <path d="M 120 50 C 140 150, 100 250, 130 350 C 160 450, 110 550, 140 650" stroke="#1e6bff" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.6" />
        <path d="M 80 150 C 60 250, 100 350, 70 450" stroke="#4d8bff" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.7" />

        {/* Оранжевые нити */}
        <path d="M 520 500 C 540 550, 500 600, 530 650 C 560 700, 510 720, 540 750" stroke="#ff7a00" strokeWidth="1.5" fill="none" filter="url(#glow)" opacity="0.8" />
        <path d="M 490 520 C 470 570, 510 620, 480 670" stroke="#ff9a3d" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.6" />
        <path d="M 550 480 C 570 530, 530 580, 560 630" stroke="#ff7a00" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.7" />

        {/* Фиолетовые нити */}
        <path d="M 80 550 C 60 600, 100 650, 70 700 C 40 750, 90 780, 60 800" stroke="#b026ff" strokeWidth="1.5" fill="none" filter="url(#glow)" opacity="0.8" />
        <path d="M 110 520 C 130 570, 90 620, 120 670" stroke="#c84dff" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.6" />
        <path d="M 50 580 C 30 630, 70 680, 40 730" stroke="#b026ff" strokeWidth="1" fill="none" filter="url(#glow)" opacity="0.7" />

        {/* Дополнительные тонкие нити по центру */}
        <path d="M 300 100 C 280 200, 320 300, 290 400 C 260 500, 310 600, 280 700" stroke="#ff2d4d" strokeWidth="0.8" fill="none" filter="url(#glow)" opacity="0.4" />
        <path d="M 320 150 C 340 250, 300 350, 330 450" stroke="#1e6bff" strokeWidth="0.8" fill="none" filter="url(#glow)" opacity="0.4" />
        <path d="M 280 500 C 260 550, 300 600, 270 650" stroke="#ff7a00" strokeWidth="0.8" fill="none" filter="url(#glow)" opacity="0.4" />
      </svg>

      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 45%, transparent 75%)",
        }}
      />
    </div>
  );
}

function GlassBackdrop() {
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: "-40px",
        zIndex: 0,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at 50% 45%, rgba(10,12,22,0.5) 0%, rgba(0,0,0,0.9) 75%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage: "radial-gradient(ellipse at 50% 45%, black 0%, transparent 70%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 45%, black 0%, transparent 70%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: "80%",
          height: "70%",
          transform: "translate(-50%, -50%)",
          background:
            "radial-gradient(circle at 35% 40%, rgba(255,46,136,0.95), transparent 55%), radial-gradient(circle at 65% 55%, rgba(0,200,255,0.85), transparent 55%), radial-gradient(circle at 50% 75%, rgba(155,92,255,0.9), transparent 55%)",
          filter: "blur(22px)",
          mixBlendMode: "screen",
          opacity: 1,
          animation: "rgbDrift 4s ease-in-out infinite alternate",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: "50%",
          height: "35%",
          transform: "translate(-50%, -50%)",
          background: "radial-gradient(ellipse at center, rgba(255,46,136,0.85), transparent 70%)",
          filter: "blur(12px)",
          mixBlendMode: "screen",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: "60%",
          height: "45%",
          transform: "translate(-50%, -50%)",
          background:
            "radial-gradient(ellipse at center, rgba(255,46,136,0.7) 0%, rgba(155,92,255,0.45) 45%, transparent 75%)",
          filter: "blur(18px)",
          mixBlendMode: "screen",
          animation: "rgbPulse 2.5s ease-in-out infinite",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)",
          opacity: 0.4,
          animation: "scan 8s linear infinite",
          mixBlendMode: "overlay",
        }}
      />
    </div>
  );
}

function ShimmerText({
  children,
  c,
  size = 20,
  weight = 700,
}: {
  children: React.ReactNode;
  c: any;
  size?: number;
  weight?: number;
}) {
  return (
    <span
      style={{
        fontSize: size,
        fontWeight: weight,
        backgroundImage: `linear-gradient(90deg, ${c.pink}, ${c.violet}, ${c.amber}, ${c.pink})`,
        backgroundSize: "300% 100%",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        backgroundClip: "text",
        animation: "shimmerText 4s linear infinite",
        display: "inline-block",
        lineHeight: 1.2,
        textAlign: "center",
        filter: "drop-shadow(0 0 10px rgba(0,0,0,0.85))",
      }}
    >
      {children}
    </span>
  );
}

export default function DarkScreen({
  c,
  stats,
  hardware,
  net,
  netProcs,
  topProcs,
  deviceSpecs,
  onExit,
}: {
  c: any;
  stats: Stats;
  hardware: Hardware;
  net: NetworkStats;
  netProcs: NetProc[];
  topProcs: TopProc[];
  deviceSpecs: DeviceSpecs | null;
  onExit: () => void;
}) {
  const [showTest, setShowTest] = useState(false);
  const [activeFn, setActiveFn] = useState<FnKey>("overview");

  const { score, bottlenecks, recs } = useMemo(() => {
    const b: Bottleneck[] = [];
    const r: Rec[] = [];

    const hasCpuTemp = stats.cpu_temp > 0;
    const hasGpuTemp = stats.gpu_temp > 0;
    const hasDiskTemp = stats.disk_temp > 0;

    // CPU
    let cpuScore = 25;
    let cpuStatus: BottleneckStatus = "ok";
    let cpuText = "В норме";

    const cpuBottleneck = stats.cpu_usage > 90 && stats.gpu_load < 55;
    const cpuHot = hasCpuTemp && stats.cpu_temp > 85;
    const cpuWarm = hasCpuTemp && stats.cpu_temp > 75;

    if (cpuBottleneck) {
      cpuStatus = "bad";
      cpuText = "Узкое место";
      cpuScore = 8;
    } else if (cpuHot || stats.cpu_usage > 90) {
      cpuStatus = "bad";
      cpuText = cpuHot ? "Перегрев" : "Предел";
      cpuScore = 10;
    } else if (cpuWarm || stats.cpu_usage > 75) {
      cpuStatus = "warn";
      cpuText = cpuWarm ? "Тепло" : "Нагрузка";
      cpuScore = 18;
    }

    b.push({
      key: "cpu",
      label: "CPU",
      status: cpuStatus,
      text: cpuText,
      percent: stats.cpu_usage,
      color: c.pink,
      detail: hasCpuTemp
        ? `${stats.cpu_usage.toFixed(0)}% · ${stats.cpu_temp.toFixed(0)}°C`
        : `${stats.cpu_usage.toFixed(0)}%`,
    });

    if (cpuBottleneck) {
      r.push({
        icon: "🔄",
        title: "Апгрейд процессора",
        desc: `${hardware.cpu_name || "CPU"} загружен на ${stats.cpu_usage.toFixed(0)}% при GPU ${stats.gpu_load.toFixed(0)}%. Замена CPU даст +20–40% FPS.`,
        tone: "bad",
      });
    } else if (cpuHot) {
      r.push({
        icon: "🧊",
        title: "Замена термопасты CPU",
        desc: `CPU на ${stats.cpu_temp.toFixed(0)}°C. Свежая паста вернёт 8–15°C запаса.`,
        tone: "warn",
      });
    } else if (cpuWarm) {
      r.push({
        icon: "🌀",
        title: "Проверь охлаждение CPU",
        desc: `CPU на ${stats.cpu_temp.toFixed(0)}°C — пока допустимо, но близко к порогу. Почисти кулеры.`,
        tone: "warn",
      });
    }

    // GPU
    let gpuScore = 25;
    let gpuStatus: BottleneckStatus = "ok";
    let gpuText = "В норме";

    const gpuHot = hasGpuTemp && stats.gpu_temp > 85;
    const gpuWarm = hasGpuTemp && stats.gpu_temp > 75;
    const gpuOverload = stats.gpu_load > 90 && stats.cpu_usage < 50;

    if (gpuHot || gpuOverload) {
      gpuStatus = "bad";
      gpuText = gpuHot ? "Перегрев" : "Узкое место";
      gpuScore = 10;
    } else if (gpuWarm || stats.gpu_load > 75) {
      gpuStatus = "warn";
      gpuText = gpuWarm ? "Тепло" : "Нагрузка";
      gpuScore = 18;
    }

    b.push({
      key: "gpu",
      label: "GPU",
      status: gpuStatus,
      text: gpuText,
      percent: stats.gpu_load,
      color: c.violet,
      detail: hasGpuTemp
        ? `${stats.gpu_load.toFixed(0)}% · ${stats.gpu_temp.toFixed(0)}°C`
        : `${stats.gpu_load.toFixed(0)}%`,
    });

    if (gpuHot) {
      r.push({
        icon: "🌡️",
        title: "Чистка / термопаста GPU",
        desc: "Видеокарта выше 85°C — продуй или замени термопасту.",
        tone: "warn",
      });
    } else if (gpuOverload) {
      r.push({
        icon: "🎮",
        title: "GPU — узкое место в играх",
        desc: `GPU загружен на ${stats.gpu_load.toFixed(0)}%, CPU — на ${stats.cpu_usage.toFixed(0)}%. Для большего FPS нужна видеокарта мощнее.`,
        tone: "warn",
      });
    }

    // RAM
    let ramScore = 25;
    let ramStatus: BottleneckStatus = "ok";
    let ramText = "Запас есть";

    if (stats.ram_usage > 90) {
      ramStatus = "bad";
      ramText = "Мало памяти";
      ramScore = 5;
    } else if (stats.ram_usage > 80) {
      ramStatus = "bad";
      ramText = "Почти заполнена";
      ramScore = 12;
    } else if (stats.ram_usage > 70) {
      ramStatus = "warn";
      ramText = "Заполнено 70%+";
      ramScore = 20;
    }

    b.push({
      key: "ram",
      label: "RAM",
      status: ramStatus,
      text: ramText,
      percent: stats.ram_usage,
      color: c.green,
      detail: `${stats.ram_usage.toFixed(0)}%${hardware.ram_total_gb ? ` · ${hardware.ram_total_gb} ГБ` : ""}`,
    });

    if (stats.ram_usage > 85) {
      r.push({
        icon: "💾",
        title: "Добавить RAM",
        desc: `Занято ${stats.ram_usage.toFixed(0)}% из ${hardware.ram_total_gb || "?"} ГБ. +16 ГБ уберёт фризы.`,
        tone: "bad",
      });
    } else if (stats.ram_usage > 70) {
      r.push({
        icon: "💾",
        title: "Следи за памятью",
        desc: `Занято ${stats.ram_usage.toFixed(0)}%. Пока нормально, но при 80%+ стоит закрыть лишние приложения.`,
        tone: "warn",
      });
    }

    // Disk
    let diskScore = 25;
    let diskStatus: BottleneckStatus = "ok";
    let diskText = "Темп. в норме";

    if (hasDiskTemp && stats.disk_temp > 60) {
      diskStatus = "bad";
      diskText = "Перегрев";
      diskScore = 10;
    } else if (hasDiskTemp && stats.disk_temp > 50) {
      diskStatus = "warn";
      diskText = "Тепло";
      diskScore = 20;
    }

    b.push({
      key: "disk",
      label: "DISK",
      status: diskStatus,
      text: diskText,
      percent: hasDiskTemp ? Math.min(stats.disk_temp, 100) : 0,
      color: c.amber,
      detail: hasDiskTemp ? `${stats.disk_temp.toFixed(0)}°C` : "—",
    });

    if (hasDiskTemp && stats.disk_temp > 60) {
      r.push({
        icon: "🔥",
        title: "Охлаждение диска",
        desc: "SSD/HDD выше 60°C теряет скорость. Поставь радиатор.",
        tone: "warn",
      });
    }

    let total = cpuScore + gpuScore + ramScore + diskScore;
    if (!hasCpuTemp) total = Math.min(total, 90);

    if (r.length === 0) {
      r.push({
        icon: "✅",
        title: "Система сбалансирована",
        desc: "Узких мест не найдено. Для апгрейда открой «Конструктор ПК».",
        tone: "ok",
      });
    }

    return { score: Math.max(0, Math.min(100, total)), bottlenecks: b, recs: r };
  }, [stats, hardware, c]);

  const toneColor: Record<Tone, string> = { ok: c.green, warn: c.amber, bad: c.danger };
  const scoreColor = score >= 80 ? c.green : score >= 55 ? c.amber : c.danger;
  const scoreLabel = score >= 80 ? "Отлично" : score >= 55 ? "Хорошо, есть куда расти" : "Нужен апгрейд";

  const overviewItems: RadialItem[] = bottlenecks.map((b) => ({
    key: b.key,
    label: b.label,
    percent: b.percent,
    status: b.status,
    text: b.text,
    color: b.color,
    detail: b.detail,
  }));

  const tempItems: RadialItem[] = bottlenecks.map((b) => {
    const raw =
      b.key === "cpu" ? stats.cpu_temp : b.key === "gpu" ? stats.gpu_temp : b.key === "disk" ? stats.disk_temp : 0;
    return {
      key: b.key,
      label: b.label,
      percent: Math.min(raw, 100),
      status: b.status,
      text: raw > 0 ? `${raw.toFixed(0)}°C` : "Нет датчика",
      color: b.color,
      detail: b.detail,
    };
  });

  const networkItems: RadialItem[] = [
    {
      key: "ping",
      label: "PING",
      percent: net.ping_ms != null ? Math.min(net.ping_ms, 100) : 0,
      status: net.ping_ms != null && net.ping_ms < 80 ? "ok" : net.ping_ms != null ? "warn" : "bad",
      text: net.ping_ms != null ? `${net.ping_ms} ms` : "Нет данных",
      color: c.blue,
      detail: "Задержка до 1.1.1.1",
    },
    {
      key: "down",
      label: "DOWN",
      percent: Math.min(net.down_mbps, 100),
      status: "ok",
      text: `${net.down_mbps.toFixed(1)} Mbps`,
      color: c.green,
      detail: "Входящий трафик",
    },
    {
      key: "up",
      label: "UP",
      percent: Math.min(net.up_mbps, 100),
      status: "ok",
      text: `${net.up_mbps.toFixed(1)} Mbps`,
      color: c.amber,
      detail: "Исходящий трафик",
    },
    {
      key: "active",
      label: "ACTIVE",
      percent: netProcs.length > 0 ? Math.min(netProcs[0].sockets, 100) : 0,
      status: "ok",
      text: netProcs.length > 0 ? netProcs[0].name : "—",
      color: c.pink,
      detail: "Активный сетевой процесс",
    },
  ];

  const processItems: RadialItem[] = topProcs.slice(0, 4).map((p, i) => ({
    key: `proc-${p.pid}`,
    label: p.name.slice(0, 10),
    percent: Math.min(p.cpu, 100),
    status: p.cpu > 50 ? "bad" : p.cpu > 20 ? "warn" : "ok",
    text: `${p.cpu.toFixed(1)}%`,
    color: [c.pink, c.violet, c.green, c.amber][i % 4],
    detail: `${p.name} · ${p.cpu.toFixed(1)}% · ${p.mem_mb.toFixed(0)} МБ`,
  }));

  const menu: { key: FnKey; label: string; icon: string }[] = [
    { key: "overview", label: "Обзор", icon: "◎" },
    { key: "score", label: "Оценка системы", icon: "★" },
    { key: "temps", label: "Температуры", icon: "🌡" },
    { key: "network", label: "Сеть", icon: "⇅" },
    { key: "processes", label: "Процессы", icon: "▤" },
  ];

  const currentItems =
    activeFn === "overview"
      ? overviewItems
      : activeFn === "temps"
      ? tempItems
      : activeFn === "network"
      ? networkItems
      : processItems;

  const centerLabel =
    activeFn === "overview"
      ? scoreLabel
      : activeFn === "temps"
      ? "Темп."
      : activeFn === "network"
      ? "Сеть"
      : "Топ";

  const centerScore =
    activeFn === "overview"
      ? score
      : activeFn === "temps"
      ? Math.max(stats.cpu_temp, stats.gpu_temp, stats.disk_temp)
      : activeFn === "network"
      ? net.ping_ms ?? 0
      : Math.round(topProcs.reduce((s, p) => s + p.cpu, 0));

  const centerColor =
    activeFn === "overview"
      ? scoreColor
      : activeFn === "temps"
      ? c.pink
      : activeFn === "network"
      ? c.blue
      : c.violet;

  const activeNetProc = netProcs.length > 0 ? netProcs[0].name : null;

  const kill = async (pid: number) => {
    try {
      await invoke("kill_process", { pid });
    } catch (e) {
      console.error("Ошибка завершения процесса:", e);
    }
  };

  const glassCardStyle: React.CSSProperties = {
    background:
      "linear-gradient(145deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 45%, rgba(255,46,136,0.06) 100%)",
    border: `1px solid ${c.border}`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 8px 32px rgba(0,0,0,0.5)",
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    borderRadius: 16,
    padding: 20,
  };

  return (
    <section
      style={{
        padding: 32,
        flex: 1,
        display: "flex",
        flexDirection: "column",
        gap: 24,
        overflowX: "hidden",
      }}
    >
      <style>{`
        @keyframes pulseDot {
          0%, 100% { opacity: 0.35; transform: scale(0.85); }
          50% { opacity: 1; transform: scale(1.25); }
        }
        @keyframes shimmerText {
          0% { background-position: 0% 50%; }
          100% { background-position: 300% 50%; }
        }
        @keyframes tabIn {
          from { opacity: 0; transform: translateY(10px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes scan {
          0%   { background-position: 0 0; }
          100% { background-position: 0 40px; }
        }
        .dark-menu::-webkit-scrollbar { width: 6px; }
        .dark-menu::-webkit-scrollbar-thumb { background: rgba(255,46,136,0.35); border-radius: 3px; }
        .dark-menu::-webkit-scrollbar-track { background: transparent; }

        @keyframes rgbDrift {
  0%   { transform: translate(-50%, -50%) scale(1); }
  50%  { transform: translate(-48%, -52%) scale(1.06); }
  100% { transform: translate(-52%, -48%) scale(1.02); }
}
@keyframes rgbPulse {
  0%, 100% { opacity: 0.85; transform: translate(-50%, -50%) scale(1); }
  50%      { opacity: 1;    transform: translate(-50%, -50%) scale(1.08); }
}

@keyframes liquidGlow {
  0% {
    transform: translate(-50%, -50%) scale(1) rotate(0deg);
    filter: blur(8px) brightness(1);
  }
  25% {
    transform: translate(-48%, -52%) scale(1.05) rotate(2deg);
    filter: blur(10px) brightness(1.1);
  }
  50% {
    transform: translate(-52%, -48%) scale(1.08) rotate(-1deg);
    filter: blur(7px) brightness(1.15);
  }
  75% {
    transform: translate(-49%, -51%) scale(1.03) rotate(1deg);
    filter: blur(9px) brightness(1.05);
  }
  100% {
    transform: translate(-51%, -49%) scale(1.06) rotate(-2deg);
    filter: blur(8px) brightness(1.1);
  }
}

@keyframes liquidDrift {
  0%   { transform: translate(0, 0) scale(1); }
  50%  { transform: translate(-2%, 2%) scale(1.04); }
  100% { transform: translate(2%, -1%) scale(1.02); }
}

      `}</style>

      {/* Заголовок */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>⚡ Kitzuro Dark</h1>
        <button
          onClick={onExit}
          style={{
            background: "rgba(255,255,255,0.06)",
            color: c.text,
            border: `1px solid ${c.border}`,
            borderRadius: 10,
            padding: "10px 18px",
            fontSize: 15,
            cursor: "pointer",
          }}
        >
          ← Обычный режим
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(240px, 300px) minmax(0, 620px) minmax(260px, 300px)",
          gap: 64,
          alignItems: "start",
          justifyContent: "center",
          width: "100%",
          maxWidth: 1600,
          margin: "0 auto",
        }}
      >
        {/* Левая колонка: меню */}
        <div
          className="dark-menu"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            maxHeight: 520,
            overflowY: "auto",
            paddingRight: 6,
            marginLeft: 20,
          }}
        >
          {menu.map((m) => {
            const active = activeFn === m.key;
            return (
              <button
                key={m.key}
                onClick={() => setActiveFn(m.key)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  background: active ? `${c.pink}18` : "transparent",
                  color: active ? c.pink : c.text,
                  border: "none",
                  borderRadius: 12,
                  padding: "18px 20px",
                  cursor: "pointer",
                  fontWeight: active ? 700 : 500,
                  fontSize: 20,
                  textAlign: "left",
                  transition: "all 200ms ease",
                  borderLeft: active ? `3px solid ${c.pink}` : "3px solid transparent",
                }}
              >
                <span style={{ fontSize: 22 }}>{m.icon}</span>
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Центр */}
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            width: "100%",
            justifySelf: "center",
          }}
        >
          {activeFn === "overview" ? <LiquidGlow /> : <GlassBackdrop />}

          <div
            key={activeFn}
            style={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
              width: "100%",
              animation: "tabIn 260ms ease",
              textAlign: "center",
            }}
          >
            {activeFn === "overview" && deviceSpecs && (
              <div
  style={{
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 20,
    width: "100%",
    maxWidth: 560,
    textAlign: "center",
    margin: "0 auto",
  }}
>
                {[
                  { label: "Имя устройства", value: deviceSpecs.device_name },
                  { label: "Процессор", value: deviceSpecs.cpu },
                  { label: "Оперативная память", value: deviceSpecs.ram },
                  { label: "Код устройства", value: deviceSpecs.device_id },
                  { label: "Код продукта", value: deviceSpecs.product_id },
                  { label: "Тип системы", value: deviceSpecs.system_type },
                ].map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 6,
                      width: "100%",
                      textAlign: "center",
                    }}
                  >
                    <span style={{ fontSize: 14, color: c.muted, letterSpacing: "0.3px" }}>{row.label}</span>
                    <ShimmerText c={c} size={30} weight={700}>
                      {row.value}
                    </ShimmerText>
                  </div>
                ))}
              </div>
            )}

            {activeFn === "score" && (
              <div
                style={{
                  width: 300,
                  height: 300,
                  borderRadius: "50%",
                  border: `12px solid ${scoreColor}`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: `0 0 48px ${scoreColor}55`,
                  background: "rgba(10,10,13,0.9)",
                }}
              >
                <div style={{ fontSize: 16, color: c.muted, textTransform: "uppercase", letterSpacing: 2 }}>
                  {scoreLabel}
                </div>
                <div style={{ fontSize: 96, fontWeight: 800, color: scoreColor, lineHeight: 1 }}>{score}</div>
                <div style={{ fontSize: 20, color: c.muted }}>/ 100</div>
              </div>
            )}

            {activeFn !== "overview" && activeFn !== "score" && (
              <RadialMenu
                items={currentItems}
                c={c}
                centerLabel={centerLabel}
                centerScore={centerScore}
                centerColor={centerColor}
              />
            )}
          </div>
        </div>

        {/* Правая колонка */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            justifySelf: "end",
            width: "100%",
            maxWidth: 300,
            marginRight: -16,
          }}
        >
          <div style={{ ...glassCardStyle, padding: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Температуры</div>
            <div style={{ display: "flex", gap: 14 }}>
              <div>
                <div style={{ fontSize: 11, color: c.muted }}>CPU</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: c.pink }}>
                  {stats.cpu_temp > 0 ? `${stats.cpu_temp.toFixed(0)}°C` : "—"}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: c.muted }}>GPU</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: c.violet }}>
                  {stats.gpu_temp > 0 ? `${stats.gpu_temp.toFixed(0)}°C` : "—"}
                </div>
              </div>
            </div>
          </div>

          <div style={{ ...glassCardStyle, padding: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Сеть и пинг</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: c.blue }}>
              {net.ping_ms != null ? `${net.ping_ms} ms` : "— ms"}
            </div>
            <div style={{ fontSize: 11, color: c.muted, marginTop: 4 }}>
              {net.ping_ms != null ? "Задержка" : "Нет данных"}
            </div>
            <div style={{ fontSize: 11, color: c.muted, marginTop: 6 }}>↓ входящий · ↑ исходящий</div>
            <div style={{ fontSize: 12, color: c.muted, marginTop: 4 }}>
              ↓ {net.down_mbps.toFixed(1)} Mbps · ↑ {net.up_mbps.toFixed(1)} Mbps
            </div>
            {activeNetProc && (
              <div style={{ fontSize: 12, color: c.text, marginTop: 8 }}>
                Активный: <span style={{ color: c.blue, fontWeight: 700 }}>{activeNetProc}</span>
              </div>
            )}
          </div>

          <div style={{ ...glassCardStyle, padding: 16 }}>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Топ процессы</div>
            {topProcs.length === 0 ? (
              <div style={{ fontSize: 12, color: c.muted }}>Нет данных</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {topProcs.map((p, i) => (
                  <div
                    key={p.pid}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                      padding: "6px 8px",
                      background: "rgba(255,255,255,0.03)",
                      borderRadius: 8,
                      border: `1px solid ${c.border}`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: "50%",
                          background: c.pink,
                          boxShadow: `0 0 8px ${c.pink}`,
                          animation: "pulseDot 1.2s ease-in-out infinite",
                          animationDelay: `${i * 0.15}s`,
                        }}
                      />
                      <span
                        style={{
                          flex: 1,
                          color: c.text,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {p.name}
                      </span>
                      <span style={{ color: c.green, fontSize: 12, fontWeight: 700 }}>{p.cpu.toFixed(1)}%</span>
                      <button
                        onClick={() => kill(p.pid)}
                        title="Завершить процесс"
                        style={{
                          background: "transparent",
                          border: "none",
                          color: c.muted,
                          fontSize: 15,
                          cursor: "pointer",
                          lineHeight: 1,
                          padding: "0 4px",
                        }}
                      >
                        ×
                      </button>
                    </div>
                    <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.08)" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${Math.min(p.cpu, 100)}%`,
                          borderRadius: 99,
                          background: c.green,
                          transition: "width 260ms ease",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Рекомендации */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          maxWidth: 760,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: 0, textAlign: "center" }}>Рекомендации</h2>
        {recs.map((rec, i) => (
          <div key={i} style={{ ...glassCardStyle, padding: 18, display: "flex", gap: 14, alignItems: "center" }}>
            <div style={{ fontSize: 24 }}>{rec.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, marginBottom: 4, color: toneColor[rec.tone], fontSize: 15 }}>
                {rec.title}
              </div>
              <div style={{ fontSize: 14, color: c.muted, lineHeight: 1.5 }}>{rec.desc}</div>
            </div>
            <button
              onClick={() => setShowTest(true)}
              style={{
                background: "rgba(255,255,255,0.06)",
                color: c.text,
                border: `1px solid ${c.border}`,
                borderRadius: 10,
                padding: "10px 16px",
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Запустить тест
            </button>
          </div>
        ))}
      </div>

      {showTest && (
        <div
          onClick={() => setShowTest(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ ...glassCardStyle, borderRadius: 20, padding: 32, maxWidth: 420, width: "90%" }}>
            <h2 style={{ marginTop: 0, marginBottom: 12, fontSize: 22 }}>Запустить тест?</h2>
            <p style={{ color: c.muted, fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
              В этой версии тест — заглушка. В будущем здесь будет стресс-тест и отчёт по стабильности.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
              <button
                onClick={() => setShowTest(false)}
                style={{
                  background: "rgba(255,255,255,0.06)",
                  color: c.text,
                  border: `1px solid ${c.border}`,
                  borderRadius: 10,
                  padding: "10px 20px",
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}