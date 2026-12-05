import { describe, expect, it } from 'vitest';
import { sanitizeAndValidateCallsign } from '../../src/engine/callsign';
import { createDefaultProfile, createDefaultSettings, createInitialProgress } from '../../src/storage/db';
import { computeSaveIntegrity } from '../../src/storage/integrity';
import { validateImportedSave } from '../../src/storage/migrations';
import { SafeJsonError, safeJsonParse } from '../../src/storage/safeJson';

describe('AT-10, AT-11, AT-12 & S06-S08: Security & Save Import Validation', () => {
  it('AT-10 / S06: Rejects __proto__, constructor, prototype keys in JSON', () => {
    expect(() => safeJsonParse('{"__proto__": {"admin": true}}')).toThrow(SafeJsonError);
    expect(() => safeJsonParse('{"nested": {"constructor": {}}}')).toThrow(SafeJsonError);
    expect(() => safeJsonParse('{"a": {"prototype": 1}}')).toThrow(SafeJsonError);
  });

  it('Rejects oversized strings and excessive nesting depth', () => {
    const deep = '{"a":'.repeat(15) + '1' + '}'.repeat(15);
    expect(() => safeJsonParse(deep)).toThrow(SafeJsonError);
    const longStr = JSON.stringify({ s: 'x'.repeat(250) });
    expect(() => safeJsonParse(longStr)).toThrow(SafeJsonError);
  });

  it('AT-12 / S08: Rejects XSS payload in callsign and strips bidi control chars', () => {
    const xss = sanitizeAndValidateCallsign('<img src=x onerror=alert(1)>');
    expect(xss.valid).toBe(false);

    const valid = sanitizeAndValidateCallsign('Comet\u202E-Lynx-42');
    expect(valid.valid).toBe(true);
    expect(valid.value).toBe('Comet-Lynx-42');
  });

  it('AT-11: Rejects save claiming Level 50 passed without Level 49 passed', async () => {
    const profile = createDefaultProfile(100);
    const settings = createDefaultSettings();
    const progress = createInitialProgress();
    progress['math:easy:050'] = {
      key: 'math:easy:050',
      unlocked: true,
      bestPercentTimes10: 900,
      bestEarned: 45,
      maxPoints: 50,
      stars: 2,
      attempts: 1,
      firstPassedAt: '2026-12-05T00:00:00Z',
    };

    const saveObj = {
      format: 'brainquest.save',
      schemaVersion: 3,
      appVersion: '3.2.0',
      exportedAt: '2026-12-05T00:00:00Z',
      data: { profile, progress, mastery: {}, revision: {}, codex: {}, settings, exams: [] },
      integrity: await computeSaveIntegrity(
        { profile, progress, mastery: {}, revision: {}, codex: {} },
        1,
      ),
    };

    const result = validateImportedSave(saveObj);
    expect(result.ok).toBe(false);
  });

  it('Accepts a consistent valid save file', async () => {
    const profile = createDefaultProfile(100);
    const settings = createDefaultSettings();
    const progress = createInitialProgress();

    const saveObj = {
      format: 'brainquest.save',
      schemaVersion: 3,
      appVersion: '3.2.0',
      exportedAt: '2026-12-05T00:00:00Z',
      data: { profile, progress, mastery: {}, revision: {}, codex: {}, settings, exams: [] },
      integrity: await computeSaveIntegrity(
        { profile, progress, mastery: {}, revision: {}, codex: {} },
        1,
      ),
    };

    const result = validateImportedSave(saveObj);
    expect(result.ok).toBe(true);
  });
});
