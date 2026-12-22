import { formatTime } from '../formatters';

describe('formatTime', () => {
  it('returns "-" for falsy input', () => {
    expect(formatTime(null)).toBe('-');
    expect(formatTime('')).toBe('-');
  });

  it('returns a time string for a valid date', () => {
    const result = formatTime('2024-06-15T14:30:00Z');
    expect(result).toMatch(/\d{1,2}:\d{2}/);
  });
});
