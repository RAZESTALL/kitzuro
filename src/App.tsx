import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import BuildScreen from "./BuildScreen";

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
  disks?: string[];
};

type Screen = "devices" | "build" | "security";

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
  danger: "#FF4D5E",
};

const lightPalette = {
  bg: "#F5F6F8",
  panel: "#FFFFFF",
  card: "#FFFFFF",
  border: "rgba(0,0,0,0.08)",
  text: "#0D0D10",
  muted: "rgba(13,13,16,0.55)",
  pink: "#D81B6A",
  pinkSoft: "rgba(216,27,106,0.12)",
  violet: "#7A4CE0",
  amber: "#D98E12",
  green: "#16A34A",
  blue: "#0284C7",
  danger: "#E11D48",
};

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return <div style={{ height: 36 }} />;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 36 - ((v - min) / range) * 32 - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" style={{ width: "100%", height: 36, display: "block" }}>
      <polyline fill="none" stroke={color} strokeWidth="2" points={points} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function formatUptime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} ч ${m} мин`;
  return `${m} мин`;
}

function VcIcon({ color, size = 64 }: { color: string; size?: number }) {
  const isPink = color === "#FF2E88" || color === "#D81B6A";
  return (
    <img
      src="/icons/vc.svg"
      alt="GPU"
      style={{
        width: size,
        height: size * 0.62,
        objectFit: "contain",
        filter: isPink
          ? "brightness(0) saturate(100%) invert(30%) sepia(94%) saturate(3418%) hue-rotate(310deg) brightness(101%) contrast(101%)"
          : "brightness(0) invert(60%)",
        transition: "filter 240ms ease, transform 260ms cubic-bezier(.2,.9,.3,1.2)",
      }}
    />
  );
}

function PcPlusIcon({ color, size = 64 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <path d="M16 14v16M8 22h16" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
      <rect x="30" y="14" width="26" height="18" rx="3" stroke={color} strokeWidth="3" />
      <path d="M43 32v6M36 38h14" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <path d="M24 46h20" stroke={color} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function LockIcon({ color, size = 64 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <rect x="16" y="28" width="32" height="26" rx="6" stroke={color} strokeWidth="3" />
      <path d="M22 28v-6a10 10 0 0120 0v6" stroke={color} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="41" r="3.5" fill={color} />
    </svg>
  );
}

export default function App() {
  const [dark, setDark] = useState(true);
  const [screen, setScreen] = useState<Screen>("devices");
  const [showParts, setShowParts] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [closing, setClosing] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [hoveredSpec, setHoveredSpec] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    cpu_temp: 0,
    cpu_usage: 0,
    ram_usage: 0,
    gpu_temp: 0,
    gpu_load: 0,
    disk_temp: 0,
  });
  const [hardware, setHardware] = useState<Hardware>({});
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [gpuHistory, setGpuHistory] = useState<number[]>([]);
  const [ramHistory, setRamHistory] = useState<number[]>([]);
  const [diskHistory, setDiskHistory] = useState<number[]>([]);
  const [lastUpdate, setLastUpdate] = useState<string>("");
  const startedAt = useRef<number>(Date.now());
  const [uptime, setUptime] = useState(0);

  const c = dark ? palette : lightPalette;

  const closeInfo = () => {
    setClosing(true);
    setTimeout(() => {
      setShowInfo(false);
      setClosing(false);
    }, 220);
  };

  useEffect(() => {
    const seen = localStorage.getItem("secpc_info_seen");
    if (!seen) {
      const t = setTimeout(() => {
        setShowInfo(true);
        localStorage.setItem("secpc_info_seen", "1");
      }, 1200);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const uptimeTimer = setInterval(() => {
      setUptime(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 1000);
    return () => clearInterval(uptimeTimer);
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const sys = await invoke<{ cpu_temp: number; cpu_usage: number; ram_usage: number; ram_total_gb: number }>("get_system_stats");
        const hw = await invoke<Hardware & { cpu_temp: number; gpu_temp: number; gpu_load: number; disk_temp: number }>("get_hardware_stats");
        const next: Stats = {
          cpu_temp: hw.cpu_temp ?? sys.cpu_temp,
          cpu_usage: sys.cpu_usage,
          ram_usage: sys.ram_usage,
          gpu_temp: hw.gpu_temp ?? 0,
          gpu_load: hw.gpu_load ?? 0,
          disk_temp: hw.disk_temp ?? 0,
        };
        setStats(next);
        setHardware({
          cpu_name: hw.cpu_name,
          gpu_name: hw.gpu_name,
          motherboard_name: hw.motherboard_name,
          ram_total_gb: Math.round(sys.ram_total_gb),
          disks: hw.disks,
        });
        setCpuHistory((prev) => [...prev.slice(-29), next.cpu_usage]);
        setGpuHistory((prev) => [...prev.slice(-29), next.gpu_load]);
        setRamHistory((prev) => [...prev.slice(-29), next.ram_usage]);
        setDiskHistory((prev) => [...prev.slice(-29), next.disk_temp]);
        setLastUpdate(new Date().toLocaleTimeString());
      } catch (e) {
        console.error("Ошибка получения статистики:", e);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => clearInterval(interval);
  }, []);

  const hasCpuTemp = stats.cpu_temp > 0;
  const hasGpuTemp = stats.gpu_temp > 0;
  const hasDiskTemp = stats.disk_temp > 0;

  const systemHealthy =
    hasCpuTemp && stats.cpu_temp < 85 &&
    (!hasGpuTemp || stats.gpu_temp < 85) &&
    stats.ram_usage < 90;

  const statusText = !hasCpuTemp
    ? "Температура CPU недоступна — запустите от имени администратора"
    : systemHealthy
    ? "Система в норме"
    : "Есть риск перегрева или перегрузки";

  const statusColor = !hasCpuTemp ? c.amber : systemHealthy ? c.green : c.danger;

  const cards = [
    { name: "Процессор", temp: hasCpuTemp ? `${stats.cpu_temp.toFixed(0)}°C` : "—", load: stats.cpu_usage, color: c.pink, history: cpuHistory },
    { name: "Видеокарта", temp: hasGpuTemp ? `${stats.gpu_temp.toFixed(0)}°C` : "—", load: stats.gpu_load, color: c.violet, history: gpuHistory },
    { name: "Память", temp: `${stats.ram_usage.toFixed(0)}%`, load: stats.ram_usage, color: c.green, history: ramHistory },
    { name: "Накопитель", temp: hasDiskTemp ? `${stats.disk_temp.toFixed(0)}°C` : "—", load: 0, color: c.amber, history: diskHistory },
  ];

  const navItems = [
    { id: "parts", title: "Мои комплектующие", desc: "Паспорт твоего железа", icon: "vc" },
    { id: "build", title: "Конструктор ПК", desc: "Подбор под бюджет и задачи", icon: "pc" },
    { id: "security", title: "Безопасность", desc: "Проверка б/у видеокарты", icon: "lock" },
  ];

  const headerTabs: { id: Screen | "community"; label: string }[] = [
    { id: "devices", label: "Устройства" },
    { id: "build", label: "Конструктор ПК" },
    { id: "security", label: "Безопасность" },
    { id: "community", label: "Сообщество" },
  ];

  const specs = [
    { label: "Процессор", value: hardware.cpu_name || "—", color: c.pink },
    { label: "Видеокарта", value: hardware.gpu_name || "—", color: c.violet },
    { label: "Материнская плата", value: hardware.motherboard_name || "—", color: c.blue },
    { label: "Оперативная память", value: hardware.ram_total_gb ? `${hardware.ram_total_gb} ГБ` : "—", color: c.green },
    { label: "Накопители", value: hardware.disks?.length ? hardware.disks.join(", ") : "—", color: c.amber },
  ];

  const saveToFile = async () => {
    const lines = [
      "KITZURO — Мои комплектующие",
      "=========================",
      ...specs.map((s) => `${s.label}: ${s.value}`),
      "",
      `Обновлено: ${new Date().toLocaleString()}`,
    ];
    const content = lines.join("\n");

    try {
      const path = await invoke<string>("save_hardware_txt", { content });
      alert(`Файл сохранён:\n${path}`);
    } catch (e) {
      console.error("Ошибка сохранения:", e);
      alert(`Не удалось сохранить файл: ${e}`);
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: c.bg, color: c.text, fontFamily: "'Segoe UI', sans-serif" }}>
      <aside style={{ width: 72, background: c.panel, borderRight: `1px solid ${c.border}`, display: "flex", flexDirection: "column", alignItems: "center", padding: "24px 0", gap: 28 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: c.pinkSoft, color: c.pink, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 18, boxShadow: `0 0 14px ${c.pinkSoft}` }}>S</div>
        <nav style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1, fontSize: 20 }}>
          <span onClick={() => { setScreen("devices"); setShowParts(false); }} style={{ cursor: "pointer", color: screen === "devices" ? c.pink : c.muted }}>🖥</span>
          <span onClick={() => setScreen("build")} style={{ cursor: "pointer", color: screen === "build" ? c.pink : c.muted }}>🧩</span>
          <span onClick={() => setScreen("security")} style={{ cursor: "pointer", color: screen === "security" ? c.pink : c.muted }}>🛡</span>
          <span onClick={() => setShowInfo(true)} style={{ cursor: "pointer", color: c.muted }}>❓</span>
          <span style={{ color: c.muted }}>⚙</span>
        </nav>
        <span style={{ color: c.muted }}>👤</span>
      </aside>

      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <header style={{ height: 60, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 32px", borderBottom: `1px solid ${c.border}`, background: c.panel }}>
          <div style={{ display: "flex", gap: 28, fontSize: 14, fontWeight: 500 }}>
            {headerTabs.map((tab) => {
              const isActive = screen === tab.id;
              const clickable = tab.id !== "community";
              return (
                <span
                  key={tab.id}
                  onClick={() => {
                    if (tab.id !== "community") {
                      setScreen(tab.id as Screen);
                      if (tab.id === "devices") setShowParts(false);
                    }
                  }}
                  style={{
                    cursor: clickable ? "pointer" : "default",
                    color: isActive ? c.pink : c.muted,
                    borderBottom: isActive ? `2px solid ${c.pink}` : "2px solid transparent",
                    paddingBottom: 18,
                    transition: "color 200ms ease, border-color 200ms ease",
                  }}
                >
                  {tab.label}
                </span>
              );
            })}
          </div>
          <button onClick={() => setDark(!dark)} style={{ background: "rgba(255,255,255,0.06)", color: c.text, border: `1px solid ${c.border}`, borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>
            {dark ? "☀ Светлая" : "🌙 Тёмная"}
          </button>
        </header>

        <div key={screen} style={{ flex: 1, display: "flex", flexDirection: "column", animation: "screenIn 240ms ease" }}>
          {screen === "devices" && (
            <section style={{ padding: 32, flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Состояние системы</h1>
                <div style={{ display: "flex", gap: 12 }}>
                  <button onClick={() => setShowInfo(true)} style={{ background: "rgba(255,255,255,0.06)", color: c.text, border: `1px solid ${c.border}`, borderRadius: 12, padding: "10px 16px", fontWeight: 600, cursor: "pointer" }}>? Как это работает</button>
                  <button onClick={() => setScreen("security")} style={{ background: c.pink, color: "#14060C", border: "none", borderRadius: 12, padding: "10px 20px", fontWeight: 700, cursor: "pointer", boxShadow: `0 0 18px ${c.pinkSoft}` }}>Проверить б/у деталь</button>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24, fontSize: 13, color: c.muted }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: statusColor, boxShadow: `0 0 8px ${statusColor}` }} />
                <span>{statusText}</span>
                <span style={{ marginLeft: "auto" }}>Мониторинг: {formatUptime(uptime)} {lastUpdate && `· Обновлено: ${lastUpdate}`}</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 24 }}>
                {cards.map((item) => (
                  <div key={item.name} style={{ background: c.card, borderRadius: 16, padding: 24, border: `1px solid ${c.border}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
                      <span style={{ fontSize: 14, color: c.muted }}>{item.name}</span>
                      <span style={{ width: 10, height: 10, borderRadius: "50%", background: item.color, marginTop: 6, boxShadow: `0 0 10px ${item.color}` }} />
                    </div>
                    <div style={{ fontSize: 34, fontWeight: 700, marginBottom: 4 }}>{item.temp}</div>
                    <div style={{ fontSize: 12, color: c.muted, marginBottom: 16 }}>Загрузка {item.load.toFixed(0)}%</div>
                    <Sparkline values={item.history} color={item.color} />
                    <div style={{ height: 6, borderRadius: 99, background: "rgba(255,255,255,0.08)", marginTop: 12 }}>
                      <div style={{ height: "100%", width: `${Math.min(item.load, 100)}%`, borderRadius: 99, background: item.color }} />
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ position: "relative", marginTop: 48, minHeight: 280 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 24,
                    padding: "20px 0",
                    opacity: showParts ? 0 : 1,
                    transform: showParts ? "translateY(12px)" : "translateY(0)",
                    pointerEvents: showParts ? "none" : "auto",
                    transition: "opacity 260ms ease, transform 260ms ease",
                  }}
                >
                  {navItems.map((item, index) => {
                    const isHovered = hovered === item.id;
                    const iconColor = isHovered ? c.pink : c.muted;
                    return (
                      <div key={item.id} style={{ display: "flex", alignItems: "center", flex: 1 }}>
                        <div
                          onMouseEnter={() => setHovered(item.id)}
                          onMouseLeave={() => setHovered(null)}
                          onClick={() => {
                            if (item.id === "parts") setShowParts(true);
                            if (item.id === "build") setScreen("build");
                            if (item.id === "security") setScreen("security");
                          }}
                          style={{
                            flex: 1,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            cursor: "pointer",
                            userSelect: "none",
                            transform: isHovered ? "scale(1.08)" : "scale(1)",
                            transition: "transform 240ms cubic-bezier(.2,.9,.3,1.2), color 240ms ease, text-shadow 240ms ease",
                            color: isHovered ? c.pink : c.muted,
                            textShadow: isHovered ? `0 0 18px ${c.pink}, 0 0 40px ${c.pinkSoft}` : "none",
                          }}
                        >
                          <div
                            style={{
                              marginBottom: 12,
                              filter: isHovered ? `drop-shadow(0 0 14px ${c.pink})` : "none",
                              transition: "filter 240ms ease, transform 260ms cubic-bezier(.2,.9,.3,1.2)",
                              transform: isHovered ? "scale(1.28)" : "scale(1)",
                            }}
                          >
                            {item.icon === "vc" && <VcIcon color={iconColor} />}
                            {item.icon === "pc" && <PcPlusIcon color={iconColor} />}
                            {item.icon === "lock" && <LockIcon color={iconColor} />}
                          </div>
                          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.5px" }}>{item.title}</div>
                          <div style={{ fontSize: 13, marginTop: 6, opacity: isHovered ? 0.85 : 0.45, transition: "opacity 240ms ease" }}>{item.desc}</div>
                        </div>

                        {index < 2 && (
                          <div
                            style={{
                              width: 1,
                              height: 110,
                              background: `linear-gradient(180deg, transparent, ${c.border}, transparent)`,
                              transform: "skewX(-18deg)",
                              flexShrink: 0,
                              margin: "0 16px",
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {showParts && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      animation: "partsIn 260ms ease",
                      display: "flex",
                      flexDirection: "column",
                      gap: 20,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Мои комплектующие</h2>
                      <div style={{ display: "flex", gap: 10 }}>
                        <button
                          onClick={saveToFile}
                          style={{
                            background: c.pink,
                            color: "#14060C",
                            border: "none",
                            borderRadius: 10,
                            padding: "8px 16px",
                            fontWeight: 700,
                            cursor: "pointer",
                            boxShadow: `0 0 16px ${c.pinkSoft}`,
                          }}
                        >
                          Сохранить в текстовый файл
                        </button>
                        <button
                          onClick={() => setShowParts(false)}
                          style={{
                            background: "rgba(255,255,255,0.06)",
                            color: c.text,
                            border: `1px solid ${c.border}`,
                            borderRadius: 10,
                            padding: "8px 14px",
                            cursor: "pointer",
                          }}
                        >
                          ← Скрыть
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                      {specs.map((s) => {
                        const active = hoveredSpec === s.label;
                        return (
                          <div
                            key={s.label}
                            onMouseEnter={() => setHoveredSpec(s.label)}
                            onMouseLeave={() => setHoveredSpec(null)}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 4,
                              cursor: "default",
                              userSelect: "text",
                            }}
                          >
                            <span style={{ fontSize: 13, color: c.muted, letterSpacing: "0.3px" }}>{s.label}</span>
                            <span
                              style={{
                                position: "relative",
                                display: "inline-block",
                                alignSelf: "flex-start",
                                fontSize: 24,
                                fontWeight: 700,
                                lineHeight: 1.25,
                                color: active ? s.color : c.text,
                                transform: active ? "scale(1.04)" : "scale(1)",
                                transformOrigin: "left center",
                                transition: "transform 220ms cubic-bezier(.2,.9,.3,1.2), color 220ms ease",
                                textShadow: active ? `0 0 18px ${s.color}` : "none",
                              }}
                            >
                              {s.value}
                              <span
                                style={{
                                  position: "absolute",
                                  left: 0,
                                  bottom: -6,
                                  height: 2,
                                  width: active ? "100%" : "0%",
                                  background: s.color,
                                  boxShadow: `0 0 12px ${s.color}, 0 0 24px ${s.color}`,
                                  borderRadius: 99,
                                  transition: "width 260ms cubic-bezier(.2,.9,.3,1), box-shadow 260ms ease",
                                }}
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {screen === "build" && <BuildScreen onBack={() => setScreen("devices")} />}

          {screen === "security" && <SecurityScreen c={c} onBack={() => setScreen("devices")} />}
        </div>
      </main>

      {showInfo && (
        <div onClick={closeInfo} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, transition: "opacity 200ms ease", opacity: closing ? 0 : 1 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: c.panel, borderRadius: 20, padding: 32, maxWidth: 720, width: "90%", color: c.text, border: `1px solid ${c.pinkSoft}`, boxShadow: "0 0 40px rgba(255,46,136,0.08)", animation: "modalIn 200ms ease", transform: closing ? "scale(0.96)" : "scale(1)", transition: "transform 200ms ease, opacity 200ms ease", opacity: closing ? 0 : 1 }}>
            <h2 style={{ marginTop: 0, marginBottom: 8 }}>Как связаны комплектующие</h2>
            <p style={{ color: c.muted, marginTop: 0, marginBottom: 24 }}>ПК — это цепочка: данные идут от накопителя к памяти, обрабатываются процессором и выводятся видеокартой. Блок питания даёт энергию всему. Когда одна часть перегружена, это видно по температуре и загрузке.</p>
            <div style={{ display: "grid", gap: 12 }}>
              {[
                { name: "Процессор", desc: "Считает всё. Высокая загрузка и температура — норма под задачами, но 90°C+ — повод проверить охлаждение." },
                { name: "Память", desc: "Хранит временные данные. Если занято больше 80–90%, система может тормозить." },
                { name: "Видеокарта", desc: "Рисует изображение и ускоряет вычисления. Под играми 70–80°C — норма, 85°C+ — стоит задуматься о корпусе и термопасте." },
                { name: "Накопитель", desc: "Хранит файлы. Высокая температура SSD (выше 70°C) может снижать скорость и срок службы." },
                { name: "Блок питания", desc: "Даёт энергию всем. Слабый или старый БП — причина случайных выключений и повреждений железа." },
              ].map((item) => (
                <div key={item.name} style={{ background: dark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{item.name}</div>
                  <div style={{ fontSize: 13, color: c.muted, lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 24, textAlign: "right" }}>
              <button onClick={closeInfo} style={{ background: c.pink, color: "#14060C", border: "none", borderRadius: 10, padding: "10px 20px", fontWeight: 700, cursor: "pointer" }}>Понятно</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes modalIn { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
        @keyframes screenIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes partsIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}

function SecurityScreen({ c, onBack }: { c: typeof palette; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [checked, setChecked] = useState<boolean[]>([false, false, false, false]);

  const steps = [
    { title: "Запроси скриншот GPU-Z", desc: "Попроси продавца прислать скриншот программы GPU-Z. Сравни название GPU, тип памяти и количество шейдеров с официальной спецификацией. Ищи метку [FAKE]." },
    { title: "Проверь версию BIOS (VBIOS)", desc: "В GPU-Z посмотри версию BIOS. Она должна быть заводской. Если продавец не может подтвердить оригинальность или версия странная — откажись." },
    { title: "Осмотри плату и кулер", desc: "Ищи пожелтение текстолита (признак майнинга), вздутые конденсаторы, люфт вентиляторов и следы открученных винтов." },
    { title: "Запусти стресс-тест", desc: "При встрече попроси запустить FurMark на 15–30 минут. Следи за температурой через HWiNFO64. Если за 2 минуты температура выше 85°C — это плохой знак." },
  ];

  const allDone = checked.every(Boolean);
  const someDone = checked.filter(Boolean).length >= 2;
  const current = steps[step];
  const isLast = step === steps.length - 1;
  const verdict = allDone ? { text: "Брать можно", color: c.green } : someDone ? { text: "Есть риски, торгуйся", color: c.amber } : { text: "Опасно, откажись", color: c.danger };

  const toggle = () => setChecked((prev) => { const next = [...prev]; next[step] = !next[step]; return next; });

  return (
    <section style={{ padding: 32, flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>Проверка б/у видеокарты</h1>
        <button onClick={onBack} style={{ background: "rgba(255,255,255,0.06)", color: c.text, border: `1px solid ${c.border}`, borderRadius: 12, padding: "10px 16px", cursor: "pointer" }}>← Назад к мониторингу</button>
      </div>
      <div style={{ maxWidth: 720, background: c.card, borderRadius: 20, padding: 32, border: `1px solid ${c.border}` }}>
        <div style={{ fontSize: 13, color: c.pink, marginBottom: 8, fontWeight: 600 }}>Шаг {step + 1} из {steps.length}</div>
        <h2 style={{ marginTop: 0, marginBottom: 12, fontSize: 22 }}>{current.title}</h2>
        <p style={{ color: c.muted, lineHeight: 1.6, marginBottom: 20 }}>{current.desc}</p>
        <label style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24, cursor: "pointer", userSelect: "none" }}>
          <input type="checkbox" checked={checked[step]} onChange={toggle} style={{ width: 18, height: 18, accentColor: c.pink }} />
          <span style={{ fontSize: 14 }}>Проверено</span>
        </label>
        <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.08)", marginBottom: 24 }}>
          <div style={{ height: "100%", width: `${((step + 1) / steps.length) * 100}%`, borderRadius: 99, background: c.pink }} />
        </div>
        {isLast && (
          <div style={{ marginBottom: 24, padding: 16, borderRadius: 12, background: c.pinkSoft, border: `1px solid ${c.border}` }}>
            <div style={{ fontSize: 13, color: c.muted, marginBottom: 6 }}>Предварительный вердикт:</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: verdict.color }}>{verdict.text}</div>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <button onClick={() => setStep((s) => Math.max(s - 1, 0))} disabled={step === 0} style={{ padding: "10px 20px", borderRadius: 10, border: `1px solid ${c.border}`, background: "transparent", color: c.text, cursor: step === 0 ? "not-allowed" : "pointer", opacity: step === 0 ? 0.4 : 1 }}>Назад</button>
          {isLast ? (
            <button onClick={() => { setChecked([false, false, false, false]); setStep(0); }} style={{ padding: "10px 20px", borderRadius: 10, border: `1px solid ${c.border}`, background: "transparent", color: c.text, cursor: "pointer" }}>Сбросить проверку</button>
          ) : (
            <button onClick={() => setStep((s) => Math.min(s + 1, steps.length - 1))} style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: c.pink, color: "#14060C", fontWeight: 700, cursor: "pointer" }}>Далее</button>
          )}
        </div>
      </div>
    </section>
  );
}