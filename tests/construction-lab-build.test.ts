import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

let fixture: string;
beforeEach(() => {
  fixture = mkdtempSync(join(tmpdir(), 'arrow-construction-build-'));
  mkdirSync(join(fixture, 'assets'));
});
afterEach(() => rmSync(fixture, { recursive: true, force: true }));

function verify(js: string, mode: 'enabled' | 'disabled') {
  writeFileSync(join(fixture, 'assets', 'fixture.js'), js);
  return execFileSync(process.execPath, ['scripts/verify-construction-lab-build.mjs', fixture, mode], { encoding: 'utf8', stdio: ['ignore','pipe','pipe'] });
}

it('rejects even one leaked Construction Lab identifier or launcher in a disabled build', () => {
  expect(JSON.parse(verify('const campaign = "Deep Weave"', 'disabled')).prototypeCount).toBe(0);
  for (const marker of ['construction-nested-weave', 'construction-cross-stitch', 'construction-seam-junction', 'data-action="construction-lab"']) {
    expect(() => verify(marker, 'disabled')).toThrow(/Construction Lab leaked/);
    expect(() => verify(marker, 'enabled')).toThrow(/Construction Lab is incomplete/);
  }
});
