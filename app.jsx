import React, { useState, useEffect, useMemo, useRef, createContext, useContext } from "https://esm.sh/react@18.3.1";
import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import {
  Plus, Bell, Check, X, Pencil, Trash2, MoreVertical,
  ChevronRight, ChevronLeft, Settings2, Heart, Zap, BookOpen, Moon, Star,
  Loader2, CalendarDays, Trophy, TrendingUp, Flame, Palette, CheckCircle2
} from "https://esm.sh/lucide-react@0.383.0?deps=react@18.3.1";
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid
} from "https://esm.sh/recharts@2.12.7?deps=react@18.3.1,react-dom@18.3.1";

/* ------------------------------------------------------------------ */
/* Local storage shim — mirrors the artifact window.storage API        */
/* so the rest of the app code needs zero changes.                     */
/* ------------------------------------------------------------------ */
const storage = {
  async get(key) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? null : { key, value: v, shared: false };
    } catch (e) {
      return null;
    }
  },
  async set(key, value) {
    try {
      localStorage.setItem(key, value);
      return { key, value, shared: false };
    } catch (e) {
      return null;
    }
  },
};

/* ------------------------------------------------------------------ */
/* Themes — coordinated palettes                                       */
/* ------------------------------------------------------------------ */

const THEMES = [
  {
    id: "monochrome", name: "أبيض وأسود",
    bg: "#FFFFFF", surface: "#F7F7F6", border: "#E7E7E7",
    ink: "#111111", inkSoft: "#6E6E6E", inkFaint: "#ADADAD",
    accent: "#111111", accentText: "#FFFFFF", dark: false,
  },
  {
    id: "sand", name: "رملي دافئ",
    bg: "#FBF8F3", surface: "#F3ECDF", border: "#E6D9C4",
    ink: "#2B241C", inkSoft: "#83725C", inkFaint: "#BBA98D",
    accent: "#B5651D", accentText: "#FFFFFF", dark: false,
  },
  {
    id: "forest", name: "غابة هادئة",
    bg: "#F6F9F4", surface: "#EAF1E5", border: "#D5E3CC",
    ink: "#1E2B1D", inkSoft: "#5E6E58", inkFaint: "#9CAE93",
    accent: "#3F7D53", accentText: "#FFFFFF", dark: false,
  },
  {
    id: "ocean", name: "محيط ساكن",
    bg: "#F4F8FA", surface: "#E7F0F4", border: "#CCE0E7",
    ink: "#132831", inkSoft: "#4C6672", inkFaint: "#93AFB9",
    accent: "#1D6F8C", accentText: "#FFFFFF", dark: false,
  },
  {
    id: "rose", name: "وردي ناعم",
    bg: "#FDF6F5", surface: "#FBEAE8", border: "#F0D6D2",
    ink: "#2E1A17", inkSoft: "#7C5851", inkFaint: "#C6A199",
    accent: "#B9503F", accentText: "#FFFFFF", dark: false,
  },
  {
    id: "twilight", name: "شفق ليلي",
    bg: "#17151E", surface: "#211E2A", border: "#332F3E",
    ink: "#F2F0F6", inkSoft: "#A79FBA", inkFaint: "#6D6680",
    accent: "#9C7CF4", accentText: "#17151E", dark: true,
  },
];

const ThemeContext = createContext(THEMES[0]);
const useTheme = () => useContext(ThemeContext);

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const bigint = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

/* ------------------------------------------------------------------ */
/* Constants                                                            */
/* ------------------------------------------------------------------ */

const WEEKDAYS_SHORT = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const WEEKDAYS_LETTER = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
const MONTHS_AR = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"
];

const CATEGORIES = [
  { id: "health", name: "صحة", icon: Heart },
  { id: "productivity", name: "إنتاجية", icon: Zap },
  { id: "learning", name: "تعلم", icon: BookOpen },
  { id: "mindfulness", name: "تأمل", icon: Moon },
  { id: "other", name: "أخرى", icon: Star },
];
const categoryById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[4];

const STORAGE_KEY = "habit-tracker-data-v1";

/* ------------------------------------------------------------------ */
/* Date helpers                                                        */
/* ------------------------------------------------------------------ */

function dkey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function addDays(d, n) {
  const nd = new Date(d);
  nd.setDate(nd.getDate() + n);
  return nd;
}
function isScheduled(habit, date) {
  if (habit.frequency === "daily") return true;
  const dow = date.getDay();
  return (habit.days || []).includes(dow);
}
function formatArabicDate(d) {
  const days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  return `${days[d.getDay()]}، ${d.getDate()} ${MONTHS_AR[d.getMonth()]}`;
}
function parseDkey(str) {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function relativeDate(dkeyStr) {
  const diff = Math.round((parseDkey(dkey(new Date())) - parseDkey(dkeyStr)) / 86400000);
  if (diff <= 0) return "اليوم";
  if (diff === 1) return "أمس";
  return `منذ ${diff} يوم`;
}
function formatShortDate(dkeyStr) {
  const d = parseDkey(dkeyStr);
  return `${d.getDate()} ${MONTHS_AR[d.getMonth()]}`;
}

/* ------------------------------------------------------------------ */
/* Root component                                                      */
/* ------------------------------------------------------------------ */

function HabitTracker() {
  const [loading, setLoading] = useState(true);
  const [habits, setHabits] = useState([]);
  const [completions, setCompletions] = useState({});
  const [backlog, setBacklog] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [themeId, setThemeId] = useState("monochrome");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [chartTab, setChartTab] = useState("week");
  const [monthOffset, setMonthOffset] = useState(0);
  const [toast, setToast] = useState(null);
  const [menuOpenId, setMenuOpenId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const toastTimer = useRef(null);

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];
  const today = new Date();

  useEffect(() => {
    (async () => {
      try {
        const res = await storage.get(STORAGE_KEY, false);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setHabits(parsed.habits || []);
          setCompletions(parsed.completions || {});
          setBacklog(parsed.backlog || []);
          setAchievements(parsed.achievements || []);
          if (parsed.theme) setThemeId(parsed.theme);
        }
      } catch (e) {
        // no existing data yet
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const persist = async (nextHabits, nextCompletions, nextTheme, nextBacklog, nextAchievements) => {
    try {
      await storage.set(
        STORAGE_KEY,
        JSON.stringify({
          habits: nextHabits, completions: nextCompletions, theme: nextTheme,
          backlog: nextBacklog, achievements: nextAchievements,
        }),
        false
      );
    } catch (e) {
      showToast("تعذّر حفظ البيانات");
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const changeTheme = (id) => {
    setThemeId(id);
    persist(habits, completions, id, backlog, achievements);
    setShowThemePicker(false);
  };

  const saveHabit = (habitData) => {
    let next;
    if (habitData.id) {
      next = habits.map((h) => (h.id === habitData.id ? habitData : h));
      showToast("تم تحديث العادة");
    } else {
      const newHabit = { ...habitData, id: `h_${Date.now()}`, createdAt: dkey(today) };
      next = [...habits, newHabit];
      showToast("تمت إضافة العادة");
    }
    setHabits(next);
    persist(next, completions, themeId, backlog, achievements);
    setModal(null);
  };

  const deleteHabit = (id) => {
    const next = habits.filter((h) => h.id !== id);
    const nextCompletions = {};
    Object.entries(completions).forEach(([date, obj]) => {
      const { [id]: _, ...rest } = obj;
      nextCompletions[date] = rest;
    });
    setHabits(next);
    setCompletions(nextCompletions);
    persist(next, nextCompletions, themeId, backlog, achievements);
    setConfirmDelete(null);
    showToast("تم حذف العادة");
  };

  const toggleCompletion = (habitId, date) => {
    const key = dkey(date);
    const dayObj = { ...(completions[key] || {}) };
    if (dayObj[habitId]) delete dayObj[habitId];
    else dayObj[habitId] = true;
    const next = { ...completions, [key]: dayObj };
    setCompletions(next);
    persist(habits, next, themeId, backlog, achievements);
  };

  const addBacklogItem = (name) => {
    if (!name.trim()) return;
    const item = { id: `b_${Date.now()}`, name: name.trim(), addedAt: dkey(today) };
    const next = [...backlog, item];
    setBacklog(next);
    persist(habits, completions, themeId, next, achievements);
  };

  const completeBacklogItem = (id) => {
    const item = backlog.find((b) => b.id === id);
    if (!item) return;
    const nextBacklog = backlog.filter((b) => b.id !== id);
    const achievement = { id: `a_${Date.now()}`, name: item.name, completedAt: dkey(today) };
    const nextAchievements = [...achievements, achievement];
    setBacklog(nextBacklog);
    setAchievements(nextAchievements);
    persist(habits, completions, themeId, nextBacklog, nextAchievements);
    showToast(`🎉 تم إنجاز: ${item.name}`);
  };

  const deleteBacklogItem = (id) => {
    const next = backlog.filter((b) => b.id !== id);
    setBacklog(next);
    persist(habits, completions, themeId, next, achievements);
  };

  const deleteAchievement = (id) => {
    const next = achievements.filter((a) => a.id !== id);
    setAchievements(next);
    persist(habits, completions, themeId, backlog, next);
  };

  const clearAllData = async () => {
    setHabits([]);
    setCompletions({});
    setBacklog([]);
    setAchievements([]);
    try {
      await storage.set(STORAGE_KEY, JSON.stringify({ habits: [], completions: {}, theme: themeId, backlog: [], achievements: [] }), false);
    } catch (e) {}
    setShowSettings(false);
    showToast("تمت إعادة تعيين البيانات");
  };

  const filteredHabits = useMemo(
    () => (selectedCategory === "all" ? habits : habits.filter((h) => h.categoryId === selectedCategory)),
    [habits, selectedCategory]
  );
  const todayScheduled = useMemo(
    () => filteredHabits.filter((h) => isScheduled(h, today)),
    [filteredHabits]
  );
  const todayCompletedCount = todayScheduled.filter((h) => completions[dkey(today)]?.[h.id]).length;
  const todayPct = todayScheduled.length ? Math.round((todayCompletedCount / todayScheduled.length) * 100) : 0;

  const computeStreak = (habit) => {
    let streak = 0;
    let cursor = new Date(today);
    for (let i = 0; i < 400; i++) {
      if (isScheduled(habit, cursor)) {
        if (completions[dkey(cursor)]?.[habit.id]) {
          streak++;
        } else if (dkey(cursor) !== dkey(today)) {
          break;
        }
      }
      cursor = addDays(cursor, -1);
    }
    return streak;
  };

  const bestStreak = habits.length ? Math.max(...habits.map((h) => computeStreak(h))) : 0;
  const avgStreak = habits.length
    ? Math.round(habits.reduce((s, h) => s + computeStreak(h), 0) / habits.length)
    : 0;

  const weekData = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today, -i);
      const scheduled = habits.filter((h) => isScheduled(h, d));
      const done = scheduled.filter((h) => completions[dkey(d)]?.[h.id]).length;
      arr.push({ label: WEEKDAYS_SHORT[d.getDay()], مكتملة: done, الإجمالي: scheduled.length });
    }
    return arr;
  }, [habits, completions]);

  const categoryData = useMemo(() => {
    return CATEGORIES.map((c) => {
      const catHabits = habits.filter((h) => h.categoryId === c.id);
      let total = 0;
      Object.values(completions).forEach((dayObj) => {
        catHabits.forEach((h) => { if (dayObj[h.id]) total++; });
      });
      return { label: c.name, الإنجازات: total };
    }).filter((c) => c.الإنجازات > 0);
  }, [habits, completions]);

  const heatmapMonth = useMemo(() => {
    const base = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay();
    const cells = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const scheduled = habits.filter((h) => isScheduled(h, d));
      const done = scheduled.filter((h) => completions[dkey(d)]?.[h.id]).length;
      const pct = scheduled.length ? done / scheduled.length : null;
      cells.push({ day, date: d, pct, done, scheduled: scheduled.length });
    }
    return { cells, label: `${MONTHS_AR[month]} ${year}` };
  }, [habits, completions, monthOffset]);

  const intensityColor = (pct) => {
    const { r, g, b } = hexToRgb(theme.accent);
    if (pct === null) return "transparent";
    const alpha = pct === 0 ? 0.08 : 0.18 + pct * 0.72;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  if (loading) {
    return (
      <div style={{ background: theme.bg, minHeight: "500px" }} className="w-full flex items-center justify-center">
        <Loader2 className="animate-spin" size={28} color={theme.inkSoft} />
      </div>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <div
        dir="rtl"
        style={{ background: theme.bg, color: theme.ink, fontFamily: "'Tajawal', sans-serif", minHeight: "500px" }}
        className="relative ht-root w-full"
      >
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800;900&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
          * { box-sizing: border-box; }
          .mono { font-family: 'JetBrains Mono', monospace; }
          .ht-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
          .ht-scroll::-webkit-scrollbar-thumb { background: ${theme.border}; border-radius: 4px; }

          .ht-root, .ht-root * {
            transition: background-color .28s ease, border-color .28s ease, color .28s ease, box-shadow .2s ease;
          }

          .ht-fade-in { animation: htFadeIn .3s cubic-bezier(.16,1,.3,1); }
          @keyframes htFadeIn { from { opacity: 0; transform: translateY(6px) scale(.98);} to { opacity: 1; transform: translateY(0) scale(1);} }

          .ht-pop { animation: htPop .35s cubic-bezier(.34,1.56,.64,1); }
          @keyframes htPop { 0% { transform: scale(.4) rotate(-10deg); opacity: 0; } 60% { transform: scale(1.15) rotate(2deg); opacity: 1; } 100% { transform: scale(1) rotate(0); } }

          .ht-check { transition: all .2s cubic-bezier(.34,1.56,.64,1) !important; }
          .ht-check:hover { transform: scale(1.06); }
          .ht-check:active { transform: scale(.92); }

          .ht-card { transition: border-color .18s ease, box-shadow .2s ease, background .2s ease, transform .18s ease !important; }
          .ht-card:hover { border-color: ${theme.accent}55 !important; transform: translateY(-1px); box-shadow: 0 6px 18px rgba(0,0,0,0.05); }

          .ht-btn { transition: opacity .15s ease, transform .12s ease, box-shadow .15s ease !important; }
          .ht-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(0,0,0,0.08); }
          .ht-btn:active { transform: scale(0.96); box-shadow: none; }

          .ht-chip { transition: all .18s cubic-bezier(.4,0,.2,1) !important; }
          .ht-chip:hover { transform: translateY(-1px); }
          .ht-chip:active { transform: scale(.96); }

          .ht-cell { transition: transform .15s cubic-bezier(.34,1.56,.64,1), box-shadow .15s ease !important; }
          .ht-cell:hover { transform: scale(1.2); box-shadow: 0 3px 10px rgba(0,0,0,0.12); z-index: 2; position: relative; }

          .ht-menu-item { transition: background-color .12s ease !important; }
          .ht-menu-item:hover { background: ${theme.surface}; }

          .ht-icon-btn:hover { background: ${theme.surface}; transform: rotate(8deg); }

          .ht-switch-knob { transition: right .2s cubic-bezier(.4,0,.2,1) !important; }

          input[type="time"] { color-scheme: ${theme.dark ? "dark" : "light"}; }
        `}</style>

        {/* max-width shell keeps things readable on large screens, fluid down to small phones */}
        <div className="w-full max-w-5xl mx-auto">
          <Header
            today={today} habits={habits}
            todayPct={todayPct} todayCompletedCount={todayCompletedCount} todayScheduled={todayScheduled}
            bestStreak={bestStreak} avgStreak={avgStreak}
            onAdd={() => setModal("new")}
            onSettings={() => setShowSettings(true)}
            onTogglePicker={() => setShowThemePicker((v) => !v)}
            showThemePicker={showThemePicker}
            onPickTheme={changeTheme}
            currentThemeId={themeId}
            onCloseThemePicker={() => setShowThemePicker(false)}
          />

          {/* category filter */}
          <div
            className="px-3 sm:px-6 md:px-8 py-3 sm:py-4 flex items-center gap-2 flex-wrap"
            style={{ borderBottom: `1px solid ${theme.border}` }}
          >
            <CategoryChip active={selectedCategory === "all"} onClick={() => setSelectedCategory("all")} label="الكل" count={habits.length} />
            {CATEGORIES.map((c) => {
              const count = habits.filter((h) => h.categoryId === c.id).length;
              if (count === 0) return null;
              return (
                <CategoryChip key={c.id} active={selectedCategory === c.id} onClick={() => setSelectedCategory(c.id)} label={c.name} count={count} Icon={c.icon} />
              );
            })}
          </div>

          <div className="px-3 sm:px-6 md:px-8 py-5 sm:py-6 grid gap-5 sm:gap-6">
            <div>
              <SectionTitle>قائمة اليوم</SectionTitle>
              {todayScheduled.length === 0 ? (
                <EmptyState onAdd={() => setModal("new")} hasAny={habits.length > 0} />
              ) : (
                <div className="grid gap-2 sm:gap-2.5 mt-3">
                  {todayScheduled.map((h, i) => (
                    <HabitRow
                      key={h.id} habit={h} done={!!completions[dkey(today)]?.[h.id]} streak={computeStreak(h)}
                      onToggle={() => toggleCompletion(h.id, today)}
                      onEdit={() => setModal(h)} onDeleteAsk={() => setConfirmDelete(h.id)}
                      menuOpen={menuOpenId === h.id} setMenuOpen={(v) => setMenuOpenId(v ? h.id : null)}
                      completions={completions} today={today} delay={i * 45}
                    />
                  ))}
                </div>
              )}
            </div>

            {habits.length > 0 && (
              <div className="grid gap-5 sm:gap-6 grid-cols-1 lg:grid-cols-2">
                <ResponsivePanel>
                  <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                    <SectionTitle>خريطة الالتزام</SectionTitle>
                    <div className="flex items-center gap-1">
                      <IconBtn onClick={() => setMonthOffset((m) => m - 1)}><ChevronRight size={15} /></IconBtn>
                      <span className="mono" style={{ fontSize: 12, color: theme.inkSoft, minWidth: 78, textAlign: "center" }}>
                        {heatmapMonth.label}
                      </span>
                      <IconBtn onClick={() => setMonthOffset((m) => Math.min(0, m + 1))} disabled={monthOffset >= 0}>
                        <ChevronLeft size={15} />
                      </IconBtn>
                    </div>
                  </div>
                  <Heatmap month={heatmapMonth} intensityColor={intensityColor} today={today} />
                  <div className="flex items-center gap-1.5 justify-end mt-3">
                    <span style={{ fontSize: 11, color: theme.inkFaint }}>أقل</span>
                    {[0, 0.25, 0.5, 0.75, 1].map((p, i) => (
                      <div key={i} style={{ width: 11, height: 11, borderRadius: 3, background: intensityColor(p), border: `1px solid ${theme.border}` }} />
                    ))}
                    <span style={{ fontSize: 11, color: theme.inkFaint }}>أكثر</span>
                  </div>
                </ResponsivePanel>

                <ResponsivePanel>
                  <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                    <SectionTitle>الإحصائيات</SectionTitle>
                    <div className="flex gap-1" style={{ background: theme.surface, borderRadius: 8, padding: 3 }}>
                      <TabBtn active={chartTab === "week"} onClick={() => setChartTab("week")}>الأسبوع</TabBtn>
                      <TabBtn active={chartTab === "category"} onClick={() => setChartTab("category")}>الفئات</TabBtn>
                    </div>
                  </div>
                  <div key={chartTab} className="ht-fade-in w-full" style={{ height: 220 }}>
                    <ResponsiveContainer>
                      {chartTab === "week" ? (
                        <BarChart data={weekData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke={theme.border} />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: theme.inkSoft, fontFamily: "Tajawal" }} axisLine={{ stroke: theme.border }} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: theme.inkSoft }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ fontFamily: "Tajawal", fontSize: 12, border: `1px solid ${theme.border}`, borderRadius: 8, background: theme.bg, color: theme.ink }}
                            cursor={{ fill: theme.surface }}
                          />
                          <Bar dataKey="مكتملة" fill={theme.accent} radius={[4, 4, 0, 0]} maxBarSize={28} />
                        </BarChart>
                      ) : (
                        <BarChart data={categoryData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                          <CartesianGrid horizontal={false} stroke={theme.border} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: theme.inkSoft }} axisLine={false} tickLine={false} />
                          <YAxis dataKey="label" type="category" width={70} tick={{ fontSize: 12, fill: theme.ink, fontFamily: "Tajawal" }} axisLine={false} tickLine={false} />
                          <Tooltip
                            contentStyle={{ fontFamily: "Tajawal", fontSize: 12, border: `1px solid ${theme.border}`, borderRadius: 8, background: theme.bg, color: theme.ink }}
                            cursor={{ fill: theme.surface }}
                          />
                          <Bar dataKey="الإنجازات" fill={theme.accent} radius={[0, 4, 4, 0]} maxBarSize={20} />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </ResponsivePanel>
              </div>
            )}

            {/* Accumulated backlog + achievements */}
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                <SectionTitle>المواد المتراكمة</SectionTitle>
                <span className="mono text-xs" style={{ color: theme.inkFaint }}>{backlog.length} في الانتظار</span>
              </div>
              <AddBacklogRow onAdd={addBacklogItem} />
              {backlog.length === 0 ? (
                <BacklogEmpty />
              ) : (
                <div className="grid gap-2 sm:gap-2.5 mt-3">
                  {backlog.map((item, i) => (
                    <BacklogRow
                      key={item.id} item={item}
                      onComplete={() => completeBacklogItem(item.id)}
                      onDelete={() => deleteBacklogItem(item.id)}
                      delay={i * 40}
                    />
                  ))}
                </div>
              )}
            </div>

            {achievements.length > 0 && (
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <SectionTitle>الإنجازات</SectionTitle>
                  <span className="mono text-xs" style={{ color: theme.inkFaint }}>{achievements.length} إنجاز</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {achievements.slice().reverse().map((a, i) => (
                    <AchievementCard key={a.id} item={a} onDelete={() => deleteAchievement(a.id)} delay={i * 40} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {modal && <HabitModal initial={modal === "new" ? null : modal} onClose={() => setModal(null)} onSave={saveHabit} />}

        {confirmDelete && (
          <ConfirmDialog
            title="حذف العادة؟" message="سيتم حذف العادة وكل سجل إنجازها نهائيًا."
            onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteHabit(confirmDelete)}
          />
        )}

        {showSettings && (
          <ConfirmDialog
            title="إعدادات البيانات" message="بياناتك محفوظة بشكل دائم على هذا الجهاز، شاملةً العادات والمواد المتراكمة والإنجازات. يمكنك إعادة تعيين كل شيء والبدء من جديد."
            confirmLabel="إعادة تعيين كل البيانات" danger
            onCancel={() => setShowSettings(false)} onConfirm={clearAllData}
          />
        )}

        {toast && (
          <div
            className="ht-fade-in fixed left-1/2 z-50 px-4 py-2.5 rounded-xl text-sm font-medium"
            style={{ bottom: 20, transform: "translateX(-50%)", background: theme.ink, color: theme.bg, boxShadow: "0 8px 24px rgba(0,0,0,0.18)" }}
          >
            {toast}
          </div>
        )}
      </div>
    </ThemeContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                               */
/* ------------------------------------------------------------------ */

function Header({
  today, todayPct, todayCompletedCount, todayScheduled, bestStreak, avgStreak, habits,
  onAdd, onSettings, onTogglePicker, showThemePicker, onPickTheme, currentThemeId, onCloseThemePicker
}) {
  const theme = useTheme();
  return (
    <div style={{ borderBottom: `1px solid ${theme.border}` }} className="px-3 sm:px-6 md:px-8 pt-5 sm:pt-6 pb-5 relative">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div style={{ width: 10, height: 10, background: theme.accent, borderRadius: 2 }} className="shrink-0" />
            <span className="mono uppercase tracking-widest" style={{ fontSize: 11, color: theme.inkFaint }}>
              Habit Tracker
            </span>
          </div>
          <h1 className="font-extrabold m-0 text-xl sm:text-2xl">عادات اليوم</h1>
          <p style={{ color: theme.inkSoft }} className="text-sm mt-0.5">{formatArabicDate(today)}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onTogglePicker}
            className="ht-btn ht-icon-btn w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ border: `1px solid ${theme.border}`, background: theme.bg }}
            aria-label="اختيار الثيم"
          >
            <Palette size={17} color={theme.inkSoft} />
          </button>
          <button
            onClick={onSettings}
            className="ht-btn w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
            style={{ border: `1px solid ${theme.border}`, background: theme.bg }}
            aria-label="الإعدادات"
          >
            <Settings2 size={17} color={theme.inkSoft} />
          </button>
          <button
            onClick={onAdd}
            className="ht-btn flex items-center gap-1.5 rounded-xl px-3.5 sm:px-4 py-2.5 text-sm font-bold cursor-pointer whitespace-nowrap"
            style={{ background: theme.accent, color: theme.accentText, border: "none", fontFamily: "inherit" }}
          >
            <Plus size={16} /> <span className="hidden xs:inline">عادة جديدة</span><span className="xs:hidden">إضافة</span>
          </button>
        </div>
      </div>

      {showThemePicker && (
        <ThemePicker current={currentThemeId} onPick={onPickTheme} onClose={onCloseThemePicker} />
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-5 sm:mt-6">
        <StatCard icon={<CalendarDays size={15} />} label="اليوم" value={`${todayPct}%`} sub={`${todayCompletedCount} / ${todayScheduled.length}`} />
        <StatCard icon={<Flame size={15} />} label="أفضل التزام" value={bestStreak} sub="يوم متتالي" />
        <StatCard icon={<TrendingUp size={15} />} label="متوسط الالتزام" value={avgStreak} sub="يوم بالمتوسط" />
        <StatCard icon={<Trophy size={15} />} label="إجمالي العادات" value={habits.length} sub="عادة نشطة" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Theme picker                                                        */
/* ------------------------------------------------------------------ */

function ThemePicker({ current, onPick, onClose }) {
  const theme = useTheme();
  return (
    <>
      <div onClick={onClose} className="fixed inset-0 z-40" />
      <div
        dir="rtl"
        className="ht-fade-in absolute z-50 top-full mt-2 left-1/2 -translate-x-1/2 p-3.5"
        style={{
          background: theme.bg, border: `1px solid ${theme.border}`, borderRadius: 16,
          boxShadow: "0 14px 34px rgba(0,0,0,0.16)",
          width: "min(300px, calc(100vw - 2rem))",
        }}
      >
        <p className="text-xs font-bold m-0 mb-2.5" style={{ color: theme.inkSoft }}>اختر الثيم</p>
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((t) => {
            const active = t.id === current;
            return (
              <button
                key={t.id}
                onClick={() => onPick(t.id)}
                className="flex items-center gap-2 px-2.5 py-2 rounded-xl cursor-pointer relative"
                style={{ border: `1.5px solid ${active ? t.accent : theme.border}`, background: t.bg, fontFamily: "inherit" }}
              >
                <span className="flex rounded-full overflow-hidden w-6 h-6 shrink-0" style={{ border: `1px solid ${t.border}` }}>
                  <span className="w-1/2" style={{ background: t.accent }} />
                  <span className="w-1/2" style={{ background: t.surface }} />
                </span>
                <span className="text-xs font-semibold" style={{ color: t.ink }}>{t.name}</span>
                {active && <CheckCircle2 size={14} color={t.accent} className="absolute left-2" />}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */

function StatCard({ icon, label, value, sub }) {
  const theme = useTheme();
  return (
    <div className="rounded-xl px-3 py-3 min-w-0" style={{ border: `1px solid ${theme.border}`, background: theme.surface }}>
      <div className="flex items-center gap-1.5 mb-2" style={{ color: theme.inkSoft }}>
        {icon}
        <span className="text-xs font-medium truncate">{label}</span>
      </div>
      <div className="mono font-bold leading-none text-lg sm:text-xl" style={{ color: theme.ink }}>{value}</div>
      <div className="text-xs mt-1 truncate" style={{ color: theme.inkFaint }}>{sub}</div>
    </div>
  );
}

function SectionTitle({ children }) {
  return <h2 className="text-base font-extrabold m-0">{children}</h2>;
}

function CategoryChip({ active, onClick, label, count, Icon }) {
  const theme = useTheme();
  return (
    <button
      onClick={onClick}
      className="ht-chip flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
      style={{
        border: `1px solid ${active ? theme.accent : theme.border}`,
        background: active ? theme.accent : theme.bg,
        color: active ? theme.accentText : theme.ink,
        fontFamily: "inherit"
      }}
    >
      {Icon && <Icon size={13} />}
      {label}
      <span className="mono rounded-lg px-1.5" style={{ fontSize: 11, opacity: 0.75, background: active ? "rgba(255,255,255,0.22)" : theme.surface }}>
        {count}
      </span>
    </button>
  );
}

function IconBtn({ children, onClick, disabled }) {
  const theme = useTheme();
  return (
    <button
      onClick={onClick} disabled={disabled}
      className="ht-btn ht-icon-btn w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
      style={{ border: `1px solid ${theme.border}`, background: theme.bg, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.35 : 1, color: theme.ink }}
    >
      {children}
    </button>
  );
}

function TabBtn({ active, onClick, children }) {
  const theme = useTheme();
  return (
    <button
      onClick={onClick}
      className="rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer"
      style={{
        border: "none", background: active ? theme.bg : "transparent", color: active ? theme.ink : theme.inkSoft,
        boxShadow: active ? "0 1px 3px rgba(0,0,0,0.08)" : "none", fontFamily: "inherit"
      }}
    >
      {children}
    </button>
  );
}

function ResponsivePanel({ children }) {
  const theme = useTheme();
  return (
    <div className="rounded-2xl p-4 sm:p-5 min-w-0" style={{ border: `1px solid ${theme.border}`, background: theme.bg }}>
      {children}
    </div>
  );
}

function AddBacklogRow({ onAdd }) {
  const theme = useTheme();
  const [value, setValue] = useState("");
  const submit = () => {
    if (!value.trim()) return;
    onAdd(value);
    setValue("");
  };
  return (
    <div className="flex items-center gap-2 mt-3">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        placeholder="أضف مادة أو مهمة متراكمة..."
        className="flex-1 min-w-0 rounded-xl px-3 py-2.5 text-sm outline-none"
        style={{ border: `1px solid ${theme.border}`, background: theme.bg, color: theme.ink, fontFamily: "inherit" }}
      />
      <button
        onClick={submit}
        className="ht-btn shrink-0 w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
        style={{ background: theme.accent, color: theme.accentText, border: "none" }}
        aria-label="إضافة"
      >
        <Plus size={17} />
      </button>
    </div>
  );
}

function BacklogRow({ item, onComplete, onDelete, delay = 0 }) {
  const theme = useTheme();
  return (
    <div
      className="ht-card ht-fade-in flex items-center gap-2.5 sm:gap-3.5 rounded-2xl px-3 py-3 sm:px-3.5"
      style={{ border: `1px solid ${theme.border}`, background: theme.bg, animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      <button
        onClick={onComplete}
        className="ht-check w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
        aria-label="تحديد كإنجاز" title="تحديد كإنجاز"
        style={{ border: `2px solid ${theme.border}`, background: "transparent" }}
      >
        <Check size={15} color={theme.inkFaint} strokeWidth={3} />
      </button>

      <div className="flex-1 min-w-0">
        <div className="font-bold truncate" style={{ fontSize: 14.5, color: theme.ink }}>{item.name}</div>
        <div className="text-xs mt-0.5" style={{ color: theme.inkFaint }}>أُضيفت {relativeDate(item.addedAt)}</div>
      </div>

      <button
        onClick={onDelete}
        className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
        style={{ border: "none", background: "transparent" }}
        aria-label="حذف"
      >
        <Trash2 size={15} color={theme.inkFaint} />
      </button>
    </div>
  );
}

function BacklogEmpty() {
  const theme = useTheme();
  return (
    <div className="ht-fade-in rounded-2xl px-5 py-7 text-center mt-3" style={{ border: `1.5px dashed ${theme.border}` }}>
      <p className="text-sm m-0" style={{ color: theme.inkSoft }}>لا توجد مواد متراكمة الآن 🎉 ضيف أول واحدة من الحقل فوق.</p>
    </div>
  );
}

function AchievementCard({ item, onDelete, delay = 0 }) {
  const theme = useTheme();
  return (
    <div
      className="ht-card ht-fade-in rounded-2xl p-3.5 relative flex flex-col items-center text-center gap-2 min-w-0"
      style={{ border: `1px solid ${theme.border}`, background: theme.surface, animationDelay: `${delay}ms`, animationFillMode: "backwards" }}
    >
      <button
        onClick={onDelete}
        className="absolute top-1.5 left-1.5 w-6 h-6 rounded-md flex items-center justify-center cursor-pointer"
        style={{ border: "none", background: "transparent" }}
        aria-label="حذف الإنجاز"
      >
        <X size={12} color={theme.inkFaint} />
      </button>
      <div className="ht-pop w-10 h-10 rounded-full flex items-center justify-center" style={{ background: theme.accent }}>
        <Trophy size={18} color={theme.accentText} />
      </div>
      <div className="min-w-0 w-full">
        <div className="font-bold text-xs truncate" style={{ color: theme.ink }} title={item.name}>{item.name}</div>
        <div className="mono text-xs mt-0.5" style={{ color: theme.inkFaint }}>{formatShortDate(item.completedAt)}</div>
      </div>
    </div>
  );
}

function MiniWeek({ habit, completions, today }) {
  const theme = useTheme();
  return (
    <div className="hidden md:flex items-center gap-1 shrink-0">
      {Array.from({ length: 7 }).map((_, i) => {
        const d = addDays(today, i - 6);
        const scheduled = isScheduled(habit, d);
        const done = completions[dkey(d)]?.[habit.id];
        return (
          <div key={i} title={dkey(d)} className="w-2 h-2 rounded-sm" style={{ background: !scheduled ? theme.surface : done ? theme.accent : theme.border }} />
        );
      })}
    </div>
  );
}

function HabitRow({ habit, done, streak, onToggle, onEdit, onDeleteAsk, menuOpen, setMenuOpen, completions, today, delay = 0 }) {
  const theme = useTheme();
  const cat = categoryById(habit.categoryId);
  const CatIcon = cat.icon;
  return (
    <div
      className="ht-card ht-fade-in flex items-center gap-2.5 sm:gap-3.5 rounded-2xl px-3 py-3 sm:px-3.5 relative"
      style={{
        border: `1px solid ${theme.border}`, background: done ? theme.surface : theme.bg,
        animationDelay: `${delay}ms`, animationFillMode: "backwards"
      }}
    >
      <button
        onClick={onToggle}
        className="ht-check w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
        aria-label="تحديد كمكتمل"
        style={{ border: `2px solid ${done ? theme.accent : theme.border}`, background: done ? theme.accent : "transparent" }}
      >
        {done && (
          <span key="check" className="ht-pop flex">
            <Check size={16} color={theme.accentText} strokeWidth={3} />
          </span>
        )}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="font-bold truncate"
            style={{ fontSize: 14.5, textDecoration: done ? "line-through" : "none", color: done ? theme.inkSoft : theme.ink, maxWidth: "100%" }}
          >
            {habit.name}
          </span>
          <span className="flex items-center gap-1 rounded-md px-1.5 shrink-0" style={{ fontSize: 11, color: theme.inkSoft, background: theme.surface, border: `1px solid ${theme.border}` }}>
            <CatIcon size={11} /> {cat.name}
          </span>
          {habit.reminderTime && (
            <span className="mono flex items-center gap-1 shrink-0" style={{ fontSize: 11, color: theme.inkSoft }}>
              <Bell size={11} /> {habit.reminderTime}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 mt-1 text-xs" style={{ color: theme.inkFaint }}>
          <Flame size={12} color={streak > 0 ? theme.accent : theme.inkFaint} />
          <span className="mono">{streak}</span> يوم التزام
        </div>
      </div>

      <MiniWeek habit={habit} completions={completions} today={today} />

      <div className="relative shrink-0">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
          style={{ border: "none", background: "transparent" }}
        >
          <MoreVertical size={16} color={theme.inkSoft} />
        </button>
        {menuOpen && (
          <div
            className="absolute top-9 left-0 rounded-xl overflow-hidden z-20"
            style={{ background: theme.bg, border: `1px solid ${theme.border}`, boxShadow: "0 8px 24px rgba(0,0,0,0.12)", minWidth: 120 }}
          >
            <MenuItem icon={<Pencil size={13} />} label="تعديل" onClick={() => { onEdit(); setMenuOpen(false); }} />
            <MenuItem icon={<Trash2 size={13} />} label="حذف" danger onClick={() => { onDeleteAsk(); setMenuOpen(false); }} />
          </div>
        )}
      </div>
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }) {
  const theme = useTheme();
  return (
    <button
      onClick={onClick}
      className="ht-menu-item w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium cursor-pointer"
      style={{ border: "none", background: "transparent", color: danger ? "#C0463A" : theme.ink, fontFamily: "inherit" }}
    >
      {icon} {label}
    </button>
  );
}

function EmptyState({ onAdd, hasAny }) {
  const theme = useTheme();
  return (
    <div className="ht-fade-in rounded-2xl px-5 py-9 text-center mt-3" style={{ border: `1.5px dashed ${theme.border}` }}>
      <div className="w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-3.5" style={{ background: theme.surface }}>
        <CalendarDays size={20} color={theme.inkSoft} />
      </div>
      <p className="font-bold text-base m-0 mb-1">{hasAny ? "لا توجد عادات مجدولة اليوم" : "لا توجد عادات بعد"}</p>
      <p className="text-xs m-0 mb-4" style={{ color: theme.inkSoft }}>{hasAny ? "جرّب فئة أخرى أو أضف عادة جديدة." : "ابدأ ببناء روتينك بإضافة أول عادة."}</p>
      <button
        onClick={onAdd}
        className="ht-btn rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer"
        style={{ background: theme.accent, color: theme.accentText, border: "none", fontFamily: "inherit" }}
      >
        <span className="flex items-center gap-1.5"><Plus size={14} /> إضافة عادة</span>
      </button>
    </div>
  );
}

function Heatmap({ month, intensityColor, today }) {
  const theme = useTheme();
  const todayKey = today ? dkey(today) : null;

  const textColor = (pct) => {
    if (pct === null) return theme.inkFaint;
    if (pct >= 0.55) return theme.accentText;
    return theme.ink;
  };

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-1.5">
        {WEEKDAYS_LETTER.map((l, i) => (
          <div key={i} className="mono text-center" style={{ fontSize: 10, color: theme.inkFaint }}>{l}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {month.cells.map((cell, i) => {
          if (!cell) return <div key={i} />;
          const isToday = todayKey === dkey(cell.date);
          return (
            <div
              key={i}
              className="ht-cell ht-fade-in flex items-center justify-center rounded-md"
              title={cell.scheduled ? `${cell.day}: ${cell.done}/${cell.scheduled}` : `${cell.day}`}
              style={{
                aspectRatio: "1", background: intensityColor(cell.pct),
                border: isToday ? `1.5px solid ${theme.accent}` : `1px solid ${theme.border}`,
                animationDelay: `${i * 6}ms`, animationFillMode: "backwards"
              }}
            >
              <span className="mono" style={{ fontSize: 10, fontWeight: isToday ? 800 : 500, color: textColor(cell.pct) }}>
                {cell.day}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ConfirmDialog({ title, message, onCancel, onConfirm, confirmLabel = "حذف", danger = true }) {
  const theme = useTheme();
  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.4)" }} onClick={onCancel}>
      <div
        className="ht-fade-in rounded-2xl p-5 sm:p-6 w-full"
        onClick={(e) => e.stopPropagation()}
        style={{ background: theme.bg, maxWidth: 340, fontFamily: "'Tajawal', sans-serif" }}
        dir="rtl"
      >
        <h3 className="text-base font-extrabold m-0 mb-2" style={{ color: theme.ink }}>{title}</h3>
        <p className="text-sm leading-relaxed m-0 mb-5" style={{ color: theme.inkSoft }}>{message}</p>
        <div className="flex gap-2">
          <button onClick={onCancel} className="flex-1 rounded-xl py-2.5 font-bold text-sm cursor-pointer" style={{ border: `1px solid ${theme.border}`, background: theme.bg, color: theme.ink, fontFamily: "inherit" }}>إلغاء</button>
          <button onClick={onConfirm} className="flex-1 rounded-xl py-2.5 font-bold text-sm cursor-pointer" style={{ border: "none", background: danger ? "#C0463A" : theme.accent, color: danger ? "#fff" : theme.accentText, fontFamily: "inherit" }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

function HabitModal({ initial, onClose, onSave }) {
  const theme = useTheme();
  const [name, setName] = useState(initial?.name || "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId || CATEGORIES[0].id);
  const [reminderOn, setReminderOn] = useState(!!initial?.reminderTime);
  const [reminderTime, setReminderTime] = useState(initial?.reminderTime || "08:00");
  const [frequency, setFrequency] = useState(initial?.frequency || "daily");
  const [days, setDays] = useState(initial?.days || [0, 1, 2, 3, 4, 5, 6]);
  const [error, setError] = useState("");

  const toggleDay = (d) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  const inputStyle = { border: `1px solid ${theme.border}`, background: theme.bg, color: theme.ink, fontFamily: "inherit" };
  const freqBtnStyle = (active) => ({ border: `1px solid ${active ? theme.accent : theme.border}`, background: active ? theme.accent : theme.bg, color: active ? theme.accentText : theme.ink, fontFamily: "inherit" });

  const handleSave = () => {
    if (!name.trim()) { setError("اكتب اسم العادة أولاً"); return; }
    if (frequency === "custom" && days.length === 0) { setError("اختر يومًا واحدًا على الأقل"); return; }
    onSave({
      id: initial?.id, name: name.trim(), categoryId, reminderTime: reminderOn ? reminderTime : null,
      frequency, days: frequency === "custom" ? days : [0, 1, 2, 3, 4, 5, 6], createdAt: initial?.createdAt,
    });
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: "rgba(0,0,0,0.4)" }} onClick={onClose}>
      <div
        className="ht-fade-in ht-scroll rounded-2xl p-5 sm:p-6 w-full overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
        style={{ background: theme.bg, maxWidth: 420, maxHeight: "88vh", fontFamily: "'Tajawal', sans-serif" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-extrabold m-0" style={{ color: theme.ink }}>{initial ? "تعديل العادة" : "عادة جديدة"}</h3>
          <button onClick={onClose} className="cursor-pointer" style={{ background: "transparent", border: "none" }}>
            <X size={19} color={theme.inkSoft} />
          </button>
        </div>

        <FieldLabel>اسم العادة</FieldLabel>
        <input
          autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(""); }}
          placeholder="مثال: شرب 8 أكواب ماء"
          className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
          style={inputStyle}
        />

        <FieldLabel className="mt-4">الفئة</FieldLabel>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = categoryId === c.id;
            return (
              <button
                key={c.id} onClick={() => setCategoryId(c.id)}
                className="ht-chip flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ border: `1px solid ${active ? theme.accent : theme.border}`, background: active ? theme.accent : theme.bg, color: active ? theme.accentText : theme.ink, fontFamily: "inherit" }}
              >
                <Icon size={13} /> {c.name}
              </button>
            );
          })}
        </div>

        <FieldLabel className="mt-4">التكرار</FieldLabel>
        <div className="flex gap-2 mb-2">
          <button onClick={() => setFrequency("daily")} className="flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer" style={freqBtnStyle(frequency === "daily")}>كل يوم</button>
          <button onClick={() => setFrequency("custom")} className="flex-1 rounded-xl py-2 text-xs font-bold cursor-pointer" style={freqBtnStyle(frequency === "custom")}>أيام محددة</button>
        </div>
        {frequency === "custom" && (
          <div className="flex gap-1.5 mt-2 flex-wrap">
            {WEEKDAYS_LETTER.map((l, i) => (
              <button
                key={i} onClick={() => toggleDay(i)}
                className="w-9 h-9 rounded-full text-xs font-bold cursor-pointer"
                style={{ border: `1px solid ${days.includes(i) ? theme.accent : theme.border}`, background: days.includes(i) ? theme.accent : theme.bg, color: days.includes(i) ? theme.accentText : theme.ink, fontFamily: "inherit" }}
              >
                {l}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between mt-5 mb-2">
          <FieldLabel className="!m-0">تذكير يومي</FieldLabel>
          <button onClick={() => setReminderOn(!reminderOn)} className="ht-btn w-10 h-6 rounded-full relative cursor-pointer p-0" style={{ border: `1px solid ${theme.border}`, background: reminderOn ? theme.accent : theme.surface }}>
            <div className="ht-switch-knob w-4 h-4 rounded-full absolute top-0.5" style={{ background: "#fff", right: reminderOn ? 21 : 3 }} />
          </button>
        </div>
        {reminderOn && (
          <div className="flex items-center gap-2">
            <Bell size={15} color={theme.inkSoft} />
            <input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="mono rounded-xl px-3 py-2.5 text-sm outline-none" style={inputStyle} />
          </div>
        )}

        {error && <p className="text-xs mt-2.5" style={{ color: "#C0463A" }}>{error}</p>}

        <button
          onClick={handleSave}
          className="ht-btn w-full mt-5 rounded-xl py-3 text-sm font-bold cursor-pointer"
          style={{ background: theme.accent, color: theme.accentText, border: "none", fontFamily: "inherit" }}
        >
          {initial ? "حفظ التعديلات" : "إضافة العادة"}
        </button>
      </div>
    </div>
  );
}

function FieldLabel({ children, className = "" }) {
  const theme = useTheme();
  return <label className={`block text-xs font-bold mb-1.5 ${className}`} style={{ color: theme.inkSoft }}>{children}</label>;
}


/* ------------------------------------------------------------------ */
/* Mount                                                                */
/* ------------------------------------------------------------------ */
const root = createRoot(document.getElementById("root"));
root.render(<HabitTracker />);
