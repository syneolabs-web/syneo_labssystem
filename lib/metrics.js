/**
 * Shared deterministic metrics and chart calculations.
 * Compatible with Node.js and Browser environments.
 */

function makeTheme(name, accentKey, canvas, border, a950, a800, a600, a100, isDark = false) {
  const textPrimary = isDark ? '#F3F5F4' : '#111827';
  const textMuted = isDark ? '#9CA3AF' : '#6B7280';
  const surface = isDark ? '#171B18' : '#FFFFFF';
  const subtle = isDark ? '#1F2421' : '#F2F4F3';
  const stripe = isDark ? '#333A35' : '#D1D5DB';

  return {
    name,
    accentKey,
    'bg-canvas': canvas,
    'bg-surface': surface,
    'bg-subtle': subtle,
    'border-subtle': border,
    'text-primary': textPrimary,
    'text-secondary': textMuted,
    'text-muted': textMuted,
    'accent-950': a950,
    'accent-900': a950,
    'accent-800': a800,
    'accent-700': a800,
    'accent-600': a600,
    'accent-500': a600,
    'accent-100': a100,
    bg: canvas,
    white: surface,
    line: border,
    ink: textPrimary,
    muted: textMuted,
    deep: a950,
    green: a800,
    mid: a600,
    soft: a600,
    light: a100,
    stripe
  };
}

export const themes = {
  '#145c40': makeTheme('Forest', 'forest', '#F6F8F7', '#E8ECEA', '#0B2E20', '#124E35', '#1E7A52', '#E7F4EE'),
  '#285a80': makeTheme('Ocean', 'ocean', '#F6F8FA', '#E6EBF0', '#0D2545', '#163F7A', '#2563EB', '#E8F1FD'),
  '#644780': makeTheme('Plum', 'plum', '#F8F7FA', '#EBE8F0', '#231042', '#4C1D95', '#7C3AED', '#F3EEFD'),
  '#9b512d': makeTheme('Ember', 'ember', '#FAF7F6', '#F0E9E6', '#431407', '#9A3412', '#EA580C', '#FDF0E8'),
  '#b84b76': makeTheme('Rose', 'rose', '#FAF7F8', '#F0E6EA', '#4A1228', '#9D224E', '#DB2777', '#FDF2F8'),
  '#d4688e': makeTheme('Sakura', 'sakura', '#FAF7F9', '#EFE6EB', '#4D1930', '#A33362', '#EC4899', '#FDF2F7'),
  '#4f46e5': makeTheme('Syneo Brand', 'syneo', '#F6F7FA', '#E6E8F0', '#1E1B4B', '#3730A3', '#4F46E5', '#EEF2FF')
};

export function getThemePalette(colorHex, darkMode = false) {
  const base = themes[colorHex] || themes['#145c40'];
  if (!darkMode) return base;

  const darkAccents = {
    '#145c40': ['forest', '#0B2E20', '#1E7A52', '#34C77B', '#132A20'],
    '#285a80': ['ocean', '#0D2545', '#2563EB', '#60A5FA', '#132338'],
    '#644780': ['plum', '#231042', '#7C3AED', '#A78BFA', '#231730'],
    '#9b512d': ['ember', '#431407', '#EA580C', '#FB923C', '#2B1B15'],
    '#b84b76': ['rose', '#4A1228', '#DB2777', '#F472B6', '#2B1721'],
    '#d4688e': ['sakura', '#4D1930', '#EC4899', '#F472B6', '#2E1822'],
    '#4f46e5': ['syneo', '#1E1B4B', '#4F46E5', '#818CF8', '#1C1D3B']
  };
  const [keyName, a950, a800, a600, a100] = darkAccents[colorHex] || darkAccents['#145c40'];
  return makeTheme(`${base.name} Dark`, keyName, '#0F1210', '#2A302C', a950, a800, a600, a100, true);
}

export function key(d) {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function worked(c, nowSec) {
  if (!c || !Number.isFinite(Number(c.start))) return 0;
  const now = nowSec || Date.now() / 1000;
  const hasEnd = c.end !== null && c.end !== undefined;
  const end = hasEnd ? Number(c.end) : now;
  const totalSpan = Math.max(0, end - Number(c.start));
  const breakSec = Math.max(0, Number(c.break_seconds) || 0);
  const activeBreak = !hasEnd && c.break_start ? Math.max(0, end - Number(c.break_start)) : 0;
  const totalBreak = Math.min(totalSpan, breakSec + activeBreak);
  return Math.max(0, totalSpan - totalBreak);
}

export function breakDuration(c, nowSec) {
  if (!c || !Number.isFinite(Number(c.start))) return 0;
  const now = nowSec || Date.now() / 1000;
  const hasEnd = c.end !== null && c.end !== undefined;
  const end = hasEnd ? Number(c.end) : now;
  const totalSpan = Math.max(0, end - Number(c.start));
  const breakSec = Math.max(0, Number(c.break_seconds) || 0);
  const activeBreak = !hasEnd && c.break_start ? Math.max(0, end - Number(c.break_start)) : 0;
  return Math.min(totalSpan, Math.max(0, breakSec + activeBreak));
}

export function series(clocks, days, nowSec = Date.now() / 1000, offset = 0) {
  const end = new Date(nowSec * 1000);
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() - offset);

  return Array.from({ length: days }, (_, i) => {
    const d = new Date(end);
    d.setDate(d.getDate() - days + 1 + i);
    const dateStr = key(d);
    const rows = (clocks || []).filter(c => key(new Date(c.start * 1000)) === dateStr);
    return {
      date: dateStr,
      hours: rows.reduce((n, c) => n + worked(c, nowSec) / 3600, 0),
      sessions: rows.length,
      people: new Set(rows.map(c => c.user_id)).size
    };
  });
}

export function completion(tasks = []) {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'Done').length;
  const ongoing = tasks.filter(t => ['In progress', 'In review'].includes(t.status)).length;
  return {
    total,
    done,
    ongoing,
    pending: Math.max(0, total - done - ongoing),
    percent: total ? Math.round((done / total) * 100) : 0,
    doneShare: total ? done / total : 0,
    ongoingShare: total ? ongoing / total : 0
  };
}

export function points(values, width = 600, height = 180, pad = 12, maxValue) {
  const max = Math.max(1, maxValue || 0, ...values);
  return values.map((v, i) => [
    pad + (i * (width - 2 * pad)) / Math.max(1, values.length - 1),
    height - pad - (v / max) * (height - 2 * pad)
  ]);
}

/**
 * Calculates current and all-time record streaks, daily status, and visual rhythm series
 * for both Pulse Daily Check-ins (standups) and Attendance / Shift Clock-ins.
 */
export function calculateMemberStreaks(userId, standups = [], clocks = [], refDate = new Date(), nowSec = Date.now() / 1000) {
  const today = typeof refDate === 'string' && refDate.length === 10
    ? new Date(refDate + 'T12:00:00')
    : new Date(refDate);
  const todayK = typeof refDate === 'string' && refDate.length === 10
    ? refDate
    : key(today);

  // Set of dates the user submitted a standup/check-in
  const standupDates = new Set();
  const standupsByDate = {};
  for (const s of standups) {
    if (s && s.owner === userId) {
      let dK = null;
      if (s.date) dK = s.date;
      else if (s.created) {
        dK = s.created.slice(0, 10);
        try { dK = key(new Date(s.created)); } catch {}
      }
      if (dK) {
        standupDates.add(dK);
        if (!standupsByDate[dK]) standupsByDate[dK] = s;
      }
    }
  }

  // Set of dates the user clocked in
  const clockDates = new Set();
  const clocksByDate = {};
  for (const c of clocks) {
    if (c && c.user_id === userId && c.start) {
      const dK = key(new Date(c.start * 1000));
      clockDates.add(dK);
      if (!clocksByDate[dK]) clocksByDate[dK] = [];
      clocksByDate[dK].push(c);
    }
  }

  const getStreak = dates => {
    let current = 0;
    const checkedToday = dates.has(todayK);
    let checkDate = new Date(today);

    if (checkedToday) {
      current = 1;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      if (dates.has(key(yesterday))) {
        checkDate = yesterday;
      } else {
        return { current: 0, checkedToday: false };
      }
    }

    while (true) {
      const k = key(checkDate);
      if (dates.has(k)) {
        if (checkDate.getTime() !== today.getTime()) {
          current++;
        }
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return { current, checkedToday };
  };

  const getBestStreak = (datesSet) => {
    if (!datesSet || datesSet.size === 0) return 0;
    const sorted = Array.from(datesSet).sort();
    if (sorted.length === 0) return 0;
    let maxS = 1;
    let curS = 1;
    for (let i = 1; i < sorted.length; i++) {
      const prevD = new Date(sorted[i - 1] + 'T12:00:00');
      const currD = new Date(sorted[i] + 'T12:00:00');
      const diffDays = Math.round((currD.getTime() - prevD.getTime()) / 86400000);
      if (diffDays === 1) {
        curS++;
        if (curS > maxS) maxS = curS;
      } else if (diffDays > 1) {
        curS = 1;
      }
    }
    return maxS;
  };

  const checkin = getStreak(standupDates);
  const clock = getStreak(clockDates);
  const bestCheckin = Math.max(checkin.current, getBestStreak(standupDates));
  const bestClock = Math.max(clock.current, getBestStreak(clockDates));

  // 14-Day Visual Rhythm Series (ordered oldest to today)
  const last14Days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dKey = key(d);
    const dayLabel = d.toLocaleDateString(undefined, { weekday: 'narrow' });
    const shortDay = d.toLocaleDateString(undefined, { weekday: 'short' });
    const shortDate = d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
    const dayClocks = clocksByDate[dKey] || [];
    const dayHours = dayClocks.reduce((sum, c) => sum + worked(c, nowSec) / 3600, 0);
    const dayStandup = standupsByDate[dKey] || null;

    last14Days.push({
      date: dKey,
      dayLabel,
      shortDay,
      shortDate,
      isToday: i === 0,
      hasCheckin: standupDates.has(dKey),
      hasClock: clockDates.has(dKey),
      hours: dayHours,
      standup: dayStandup
    });
  }

  // 7-Day series (last 7 days of 14)
  const last7Days = last14Days.slice(7);

  return {
    checkinStreak: checkin.current,
    checkedToday: checkin.checkedToday,
    bestCheckinStreak: bestCheckin,
    clockStreak: clock.current,
    clockedToday: clock.checkedToday,
    bestClockStreak: bestClock,
    last7Days,
    last14Days,
    totalCheckins: standupDates.size,
    totalClockDays: clockDates.size
  };
}
