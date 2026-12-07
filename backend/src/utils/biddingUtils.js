// Prototype fare estimates, NOT live market fares. All money is stored in sen.
export function decimalToHundredths(value, label) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new Error(`${label} must be a number with at most two decimal places.`);
  }
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error(`${label} must be a non-negative number with at most two decimal places.`);
  }
  const [whole, fraction = ''] = text.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`${label} is too large.`);
  return Number(result);
}

export function quoteFare(distanceKm) {
  const distance100 = decimalToHundredths(distanceKm, 'Distance');
  if (distance100 < 1 || distance100 > 100000) {
    throw new Error('Distance must be between 0.01 and 1000 km.');
  }
  return {
    distanceKm: distance100 / 100,
    suggestedMinSen: 300 + distance100,
    suggestedMaxSen: 500 + Math.round(distance100 * 140 / 100)
  };
}

export function parseBid(bidRM) {
  // No minimum or maximum based on the suggested range. RM0 is allowed.
  const sen = decimalToHundredths(bidRM, 'Bid price');
  // Technical bound only; permits exact totals for up to seven passengers.
  if (sen > Math.floor(Number.MAX_SAFE_INTEGER / 7)) throw new Error('Bid price is too large.');
  return sen;
}

export function rangeStatus(bidSen, min, max) {
  return bidSen < min ? 'below' : bidSen > max ? 'above' : 'within';
}

export function timeToMinutes(time) {
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [h, m] = time.split(':').map(Number);
  return 60 * h + m;
}

export function minutesToTime(value) {
  const n = Math.max(0, Math.min(1439, Math.trunc(value)));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

// Recompute a timetable-derived window using the existing prototype rules.
export function travelWindow(schedules, preferences = {}, direction) {
  if (!['morning', 'evening'].includes(direction) || !schedules.length) return null;
  if (preferences[direction === 'morning' ? 'morningRide' : 'eveningRide'] === false) return null;
  const intervals = schedules.map(s => [timeToMinutes(s.startTime), timeToMinutes(s.endTime)]);
  if (intervals.some(([s, e]) => !Number.isFinite(s) || !Number.isFinite(e) || e <= s)) return null;
  const wait = Math.trunc(Number(preferences.maxWaitingTime ?? 30));
  const buffer = Math.trunc(Number(preferences.arrivalBuffer ?? 15));
  if (!Number.isFinite(wait) || !Number.isFinite(buffer) || wait < 0 || buffer < 0) return null;
  if (direction === 'morning') {
    const latest = Math.min(...intervals.map(([s]) => s)) - buffer;
    return { earliestTime: minutesToTime(latest - wait), latestTime: minutesToTime(latest) };
  }
  const earliest = Math.max(...intervals.map(([, e]) => e));
  return { earliestTime: minutesToTime(earliest), latestTime: minutesToTime(earliest + wait) };
}

export function commonWindow(windows, direction) {
  if (!windows.length || !['morning', 'evening'].includes(direction)) return null;
  const intervals = windows.map(w => [timeToMinutes(w.earliestTime), timeToMinutes(w.latestTime)]);
  if (intervals.some(([s, e]) => !Number.isFinite(s) || !Number.isFinite(e) || e < s)) return null;
  const earliest = Math.max(...intervals.map(([s]) => s));
  const latest = Math.min(...intervals.map(([, e]) => e));
  if (earliest > latest) return null;
  const selected = direction === 'morning' ? latest : earliest;
  return {
    earliestTime: minutesToTime(earliest),
    latestTime: minutesToTime(latest),
    selectedTime: minutesToTime(selected),
    additionalWaitingMinutes: intervals.reduce((sum, [s, e]) => sum + (direction === 'morning' ? e - selected : selected - s), 0)
  };
}
