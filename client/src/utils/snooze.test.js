import { describe, expect, it } from 'vitest';
import { snoozeOptions } from './snooze';

// 2026-12-12 10:00 IST = 04:30 UTC
const MORNING = Date.UTC(2026, 11, 12, 4, 30);
// 2026-12-12 20:45 IST = 15:15 UTC
const LATE = Date.UTC(2026, 11, 12, 15, 15);

describe('snoozeOptions', () => {
  it('offers tonight 9 PM IST in the morning', () => {
    const opts = snoozeOptions(MORNING);
    expect(opts.map((o) => o.id)).toEqual(['10m', '1h', 'tonight', 'tomorrow']);
    expect(opts.find((o) => o.id === 'tonight').at).toBe('2026-12-12T15:30:00.000Z');
    expect(opts.find((o) => o.id === 'tomorrow').at).toBe('2026-12-13T03:30:00.000Z');
    expect(opts[0].at).toBe('2026-12-12T04:40:00.000Z');
  });

  it('drops tonight when 9 PM is less than 30 minutes away', () => {
    const ids = snoozeOptions(LATE).map((o) => o.id);
    expect(ids).toEqual(['10m', '1h', 'tomorrow']);
  });

  it('tomorrow follows the IST calendar day after midnight UTC differences', () => {
    // 2026-12-12 23:30 IST = 18:00 UTC: tomorrow is 13 Dec 9 AM IST
    const opts = snoozeOptions(Date.UTC(2026, 11, 12, 18, 0));
    expect(opts.find((o) => o.id === 'tomorrow').at).toBe('2026-12-13T03:30:00.000Z');
  });

  it('never moves a future reminder earlier, and offers one day later', () => {
    // due 13 Dec 02:00 IST (= 12 Dec 20:30 UTC), now 12 Dec 22:15 IST
    const now = Date.UTC(2026, 11, 12, 16, 45);
    const due = Date.UTC(2026, 11, 12, 20, 30);
    const opts = snoozeOptions(now, due);
    expect(opts.map((o) => o.id)).toEqual(['tomorrow', 'plus1d']);
    expect(opts[1].at).toBe('2026-12-13T20:30:00.000Z');
  });
});
