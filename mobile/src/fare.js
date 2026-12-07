// Same demonstration formula as the backend. Server computes the stored quote.
export function toHundredths(value) {
  const text = String(value ?? '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(result) && result <= Math.floor(Number.MAX_SAFE_INTEGER / 7) ? result : null;
}
export function estimate(distance) {
  const d = toHundredths(distance);
  if (d === null || d < 1 || d > 100000) return null;
  return {suggestedMinSen: 300 + d, suggestedMaxSen: 500 + Math.round(d * 140 / 100)};
}
export const money = sen => `RM ${Math.floor(sen / 100)}.${String(sen % 100).padStart(2, '0')}`;
export const range = q => `${money(q.suggestedMinSen)} – ${money(q.suggestedMaxSen)}`;
export const rangeLabel = b => b.bidSen < b.suggestedMinSen ? 'Below suggested range' : b.bidSen > b.suggestedMaxSen ? 'Above suggested range' : 'Within suggested range';
export const idOf = value => String(value?._id ?? value);
export function sharedWindow(offer, candidates) {
  if (!offer || !candidates.length) return null;
  const windows = [offer, ...candidates];
  const starts = windows.map(w => w.earliestTime).sort();
  const earliestTime = starts[starts.length - 1];
  const latestTime = windows.map(w => w.latestTime).sort()[0];
  if (earliestTime > latestTime) return null;
  return {earliestTime, latestTime, selectedTime: offer.direction === 'morning' ? latestTime : earliestTime};
}
