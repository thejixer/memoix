// Exercise the real sync, reader, database and marker queries. Only native APIs are substituted.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const compiled = new Map();
function fixture(t, overrides = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  async function transaction(work) {
    db.exec('BEGIN');
    try {
      await work(connection);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  const connection = {
    execAsync: async query => db.exec(query),
    getFirstAsync: async (query, ...args) => db.prepare(query).get(...args) ?? null,
    getAllAsync: async (query, ...args) => db.prepare(query).all(...args),
    runAsync: async (query, ...args) => {
      const result = db.prepare(query).run(...args);
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowid };
    },
    withTransactionAsync: transaction,
    withExclusiveTransactionAsync: transaction,
  };
  const grants = [];
  const requests = [];
  let registered = false;
  const native = {
    getSdkStatus: async () => 3, SdkAvailabilityStatus: { SDK_AVAILABLE: 3 },
    initialize: async () => true,
    HealthConnectFeature: { READ_HEALTH_DATA_IN_BACKGROUND: 1 },
    FeatureStatus: { AVAILABLE: 2 }, getFeatureStatus: async () => 2,
    requestPermission: async permissions => {
      requests.push(permissions.map(p => p.recordType));
      grants.push(...permissions);
      return grants;
    },
    getGrantedPermissions: async () => grants,
    readRecords: async () => ({ records: [] }),
    aggregateRecord: async () => ({ COUNT_TOTAL: 0, DISTANCE: { inMeters: 0 }, dataOrigins: [] }),
    ...overrides,
  };
  const modules = new Map(Object.entries({
    'react-native': { Platform: { OS: 'android' } },
    'expo-background-task': {
      registerTaskAsync: async () => { registered = true; },
      unregisterTaskAsync: async () => { registered = false; },
    },
    'expo-task-manager': { isTaskRegisteredAsync: async () => registered },
    'expo-document-picker': {}, 'expo-file-system': {}, 'expo-file-system/legacy': {}, 'expo-sharing': {},
    'expo-sqlite': { openDatabaseAsync: async () => connection },
    'react-native-health-connect': native,
  }));
  function load(name) {
    if (modules.has(name)) return modules.get(name);
    if (!name.startsWith('.')) return require(name);
    const file = path.resolve(__dirname, '../src', name);
    if (file.endsWith('.json')) return require(file);
    if (!compiled.has(file)) {
      const { outputText } = ts.transpileModule(readFileSync(file + '.ts', 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
      });
      compiled.set(file, new Function('require', 'exports', outputText));
    }
    const exports = {};
    modules.set(name, exports);
    compiled.get(file)(load, exports);
    return exports;
  }
  const sync = load('./healthSync');
  const storage = load('./database');
  const enable = async () => sync.updateHealthPreferences({ ...await sync.getHealthPreferences(), enabled: true }, true);
  const entries = async (tag = '#daily_health') => (await storage.getMemoryPage(tag, '', '', 20, 0)).items;
  return { db, native, grants, requests, registered: () => registered, sync, storage, enable, entries };
}

const steps = async ({ recordType }) => recordType === 'Steps'
  ? { COUNT_TOTAL: 3210, dataOrigins: [] }
  : { DISTANCE: { inMeters: 0 }, dataOrigins: [] };

test('granted access and positive totals without origins produce four linked memos exactly once', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  await f.enable();
  await f.sync.syncHealth('manual');
  const entries = await f.entries();
  assert.equal(entries.length, 4);
  assert.ok(entries.every(entry => entry.content === '#daily_health\nSteps: 3210'));
  await f.sync.syncHealth('manual');
  assert.deepEqual(await f.entries(), entries);
  assert.equal((await f.sync.getHealthStatus()).report.unchanged, 4);
});

test('missing records are distinguished from successful imports', async t => {
  const f = fixture(t);
  await f.enable();
  await f.sync.syncHealth('manual');
  assert.equal((await f.entries()).length, 0);
  const state = await f.sync.getHealthStatus();
  assert.equal(state.lastSuccess, null);
  assert.equal(state.report.outcome, 'empty');
});

test('distance failure still imports steps on every date', async t => {
  const f = fixture(t, { aggregateRecord: async request => {
    if (request.recordType === 'Distance') throw Error('read failed');
    return { COUNT_TOTAL: 123, dataOrigins: ['test'] };
  } });
  await f.enable();
  await f.sync.syncHealth('manual');
  assert.equal((await f.entries()).length, 4);
  assert.equal((await f.sync.getHealthStatus()).report.outcome, 'partial');
});

test('one conflict skips only its date, and a stale editor cannot overwrite newer metrics', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  const base = { type: 'memo', amount: null, occurredAt: new Date().toISOString(), content: '#daily_health\nHandwritten' };
  await f.storage.saveMemory(base);
  await f.storage.saveMemory(base);
  await f.enable();
  const report = await f.sync.syncHealth('manual');
  assert.equal(report.created, 3);
  assert.equal(report.days[0].write, 'conflict');
  const entries = await f.entries();
  assert.equal(entries.filter(m => m.content === base.content).length, 2);
  const edited = entries.find(m => m.content.includes('Steps:'));
  await assert.rejects(f.storage.saveMemory({ ...edited, originalContent: 'outdated', content: 'my draft' }));
  assert.equal((await f.storage.getMemoryById(edited.id)).content, edited.content);
});

test('tag change rolls back all earlier writes on interruption and can be retried', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  const prefs = await f.enable();
  await f.sync.syncHealth('manual');
  f.db.exec("CREATE TRIGGER interrupted BEFORE UPDATE ON memories WHEN OLD.id = 2 BEGIN SELECT RAISE(ABORT,'interrupted'); END");
  await assert.rejects(f.sync.updateHealthPreferences({ ...prefs, tag: '#new' }));
  assert.equal((await f.entries()).length, 4);
  assert.equal((await f.sync.getHealthPreferences()).tag, prefs.tag);
  f.db.exec('DROP TRIGGER interrupted');
  await f.sync.updateHealthPreferences({ ...prefs, tag: '#new' });
  assert.equal((await f.entries('#new')).length, 4);
  assert.equal((await f.entries()).length, 0);
});

test('new install and restore are silent, manual reads work with partial access, metric prompts are scoped', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  await f.sync.reconcileHealthSchedule();
  assert.equal(f.registered(), false);
  assert.equal(f.requests.length, 0);
  const prefs = await f.enable();
  assert.equal(f.registered(), true);
  f.grants.splice(0, f.grants.length, { recordType: 'Steps', accessType: 'read' });
  await f.sync.reconcileHealthSchedule();
  assert.equal(f.registered(), false);
  assert.equal(f.requests.length, 1);
  const report = await f.sync.syncHealth('manual');
  assert.equal(report.outcome, 'partial');
  assert.equal(report.days[0].metrics.sleep, 'denied');
  assert.equal(report.created, 4);
  await f.sync.updateHealthPreferences(prefs, 'naps');
  assert.deepEqual(f.requests[1], ['SleepSession']);
  await f.sync.updateHealthPreferences({ ...prefs, enabled: false });
  await f.sync.syncHealth('manual');
  assert.equal((await f.entries()).length, 4);
});

test('same-date sleep, naps, verified zero steps and handwritten lines survive repeated sync', async t => {
  const today = new Date();
  const time = hour => new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour).toISOString();
  const f = fixture(t, {
    readRecords: async (_type, options) => options.pageToken
      ? { records: [{ startTime: time(12), endTime: time(13) }] }
      : { records: [{ startTime: time(1), endTime: time(7) }], pageToken: 'more' },
    aggregateRecord: async () => ({ COUNT_TOTAL: 0, dataOrigins: ['test'] }),
  });
  const content = '#daily_health\nSteps: ask @Sam about the hike';
  await f.storage.saveMemory({ type: 'memo', amount: null, occurredAt: time(12), content });
  await f.enable();
  await Promise.all([f.sync.syncHealth('manual'), f.sync.syncHealth('manual')]);
  const entries = await f.entries();
  assert.equal(entries.length, 4);
  assert.ok(entries[0].content.includes(content));
  assert.match(entries[0].content, /Sleep: .*\nNaps: 1h 00m\nSteps: 0$/);
  assert.deepEqual(entries[0].people, ['sam']);
});

test('scheduled checks skip completed windows and do not overwrite manual status', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  const prefs = await f.enable();
  await f.sync.updateHealthPreferences({ ...prefs, sleepTime: '00:00', activityTime: '00:00' });
  const report = await f.sync.syncHealth('scheduled');
  assert.equal(report.created, 3);
  assert.equal(await f.sync.syncHealth('scheduled'), undefined);
  assert.equal((await f.sync.syncHealth('manual')).created, 1);
  assert.equal((await f.entries()).length, 4);
});

test('late distance updates existing memos, keeping previous steps, text and highlights', async t => {
  const f = fixture(t, { aggregateRecord: steps });
  await f.enable();
  await f.sync.syncHealth('manual');
  const first = (await f.entries())[0];
  const content = first.content + '\nSteps: walk home';
  const start = content.indexOf('walk');
  await f.storage.saveMemory({ ...first, content, highlights: [{ start, end: start + 4, color: '#FF0000' }] });
  f.native.aggregateRecord = async ({ recordType }) => recordType === 'Steps'
    ? { COUNT_TOTAL: 0 } : { DISTANCE: { inMeters: 9040 } };
  const report = await f.sync.syncHealth('manual');
  assert.equal(report.updated, 4);
  assert.equal(report.created, 0);
  const updated = await f.storage.getMemoryById(first.id);
  assert.equal(updated.content, content + '\nDistance: 9.0 km');
  assert.equal(updated.highlights[0].start, start);
  assert.equal((await f.entries()).length, 4);
  assert.ok(!JSON.stringify(report).includes('9040'));
});

test('older state survives restore without prompts and empty reads do not inherit false success', async t => {
  const f = fixture(t);
  await f.storage.setAppSetting('health_sync_preferences', JSON.stringify({ enabled: true }));
  await f.storage.setAppSetting('health_sync_state', JSON.stringify({
    lastSuccess: '2026-12-28T05:00:00Z', memoryIds: { '2026-12-28': 123 },
  }));
  await f.sync.reconcileHealthSchedule();
  assert.equal(f.requests.length, 0);
  assert.equal(f.registered(), false);
  assert.equal((await f.sync.getHealthStatus()).report, undefined);
  await f.enable();
  const report = await f.sync.syncHealth('manual');
  assert.equal(report.outcome, 'empty');
  const status = await f.sync.getHealthStatus();
  assert.equal(status.lastSuccess, null);
  assert.equal(status.memoryIds['2026-12-28'], 123);
});

test('manual import works when the background capability check fails and survives a scheduled check', async t => {
  const f = fixture(t, { aggregateRecord: steps, getFeatureStatus: async () => { throw Error('unsupported'); } });
  const prefs = await f.enable();
  assert.equal(f.registered(), false);
  assert.deepEqual(f.requests[0], ['SleepSession', 'Steps', 'Distance']);
  await f.sync.updateHealthPreferences({ ...prefs, sleepTime: '00:00', activityTime: '00:00' });
  const report = await f.sync.syncHealth('manual');
  assert.equal(report.created, 4);
  assert.equal(await f.sync.syncHealth('scheduled'), undefined);
  assert.deepEqual((await f.sync.getHealthStatus()).report, report);
});
