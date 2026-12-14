import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createAccountControls } from '@/api/accounts';
import { JsonStorageManager } from '@/storage/json-storage';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('account quota controls', () => {
  let storage: JsonStorageManager;
  let tmpDir: string;
  let controls: ReturnType<typeof createAccountControls>;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fsh-quota-'));
    storage = new JsonStorageManager({ path: path.join(tmpDir, 'test.db') });
    await storage.initialize();
    controls = createAccountControls(storage);
  });

  afterEach(async () => {
    await storage.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('reserves up to the daily limit and blocks afterwards', async () => {
    for (let i = 0; i < 20; i++) {
      expect(await controls.reserveSearch('consumer-a', 20)).toBe(true);
    }
    expect(await controls.reserveSearch('consumer-a', 20)).toBe(false);
    const quota = await controls.quota('consumer-a', 20);
    expect(quota.used).toBe(20);
    expect(quota.remaining).toBe(0);
  });

  it('releases a reservation so failed operations do not consume quota', async () => {
    await controls.reserveSearch('consumer-a', 20);
    await controls.reserveSearch('consumer-a', 20);
    await controls.releaseSearch('consumer-a');
    const quota = await controls.quota('consumer-a', 20);
    expect(quota.used).toBe(1);
    expect(quota.remaining).toBe(19);
    expect(await controls.reserveSearch('consumer-a', 20)).toBe(true);
  });

  it('never releases below zero', async () => {
    await controls.releaseSearch('consumer-a');
    const quota = await controls.quota('consumer-a', 20);
    expect(quota.used).toBe(0);
    expect(quota.remaining).toBe(20);
  });

  it('isolates quota between consumers', async () => {
    for (let i = 0; i < 20; i++) await controls.reserveSearch('consumer-a', 20);
    expect(await controls.reserveSearch('consumer-b', 20)).toBe(true);
    expect((await controls.quota('consumer-b', 20)).used).toBe(1);
  });
});
