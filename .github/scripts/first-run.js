#!/usr/bin/env node
'use strict';

// A test site's first run, and its check before each run, through Grafana's own HTTP API, with its admin's basic
// authentication (GRAFANA_ADMIN_USER, default admin; GRAFANA_ADMIN_PASSWORD, required, never printed). For this pack's
// own test sites (.github/scripts/build-site.sh).
//
//   node .github/scripts/first-run.js <the site's address> ready
//
// It makes, when they are not there:
//   - the TestData data source the scenarios read: named "TestData", uid "testdata", the default data source;
//   - this pack's fixtures (tests/fixtures/dashboards/*.json): each dashboard by its own uid, over what is there.
// It removes what a run left behind, when a scenario stopped before it removed its own: dashboards, folders, data
// sources, alert rules and annotations named "Webship test …", and the deleted alert rules of that name, which the app
// keeps (one per delete) until they are deleted for good. Deleted dashboards stay in the app's history (one per uid,
// replaced at each delete; neither line deletes them for good): it says how many.
//
// Node.js 24's own fetch; nothing else.

const fs = require('fs');
const path = require('path');

const base = (process.argv[2] || '').replace(/\/+$/, '');
const what = process.argv[3];
const username = process.env.GRAFANA_ADMIN_USER || 'admin';
const password = process.env.GRAFANA_ADMIN_PASSWORD;
if (!base || !password || what !== 'ready') {
  console.error('Usage: GRAFANA_ADMIN_PASSWORD=… node .github/scripts/first-run.js <the site\'s address> ready');
  process.exit(2);
}
const AUTH = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
const TEST = /^Webship test\b/;
const say = (m) => console.log(m);

async function call(method, p, body) {
  const res = await fetch(base + p, {
    method,
    headers: { Authorization: AUTH, 'Content-Type': 'application/json', 'X-Disable-Provenance': 'true' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, json, text };
}
async function must(method, p, body) {
  const r = await call(method, p, body);
  if (r.status >= 400) throw new Error(`${method} ${p} answered ${r.status}: ${r.text.slice(0, 160)}`);
  return r.json;
}

async function ready() {
  const user = await call('GET', '/api/user');
  if (user.status !== 200) throw new Error(`"${username}" did not sign in to the API (${user.status}).`);

  // The TestData data source the scenarios read.
  const sources = await must('GET', '/api/datasources');
  if (!sources.some((d) => d.uid === 'testdata')) {
    await must('POST', '/api/datasources', { name: 'TestData', uid: 'testdata', type: 'grafana-testdata-datasource', access: 'proxy', isDefault: true });
    say('The TestData data source is made (uid testdata, the default).');
  }

  // What a run left behind.
  for (const d of sources.filter((x) => TEST.test(x.name) || /^grafana-testdata-datasource(-\d+)?$/.test(x.name))) {
    await call('DELETE', `/api/datasources/uid/${d.uid}`);
    say(`Removed the data source "${d.name}" a run left.`);
  }
  for (const rule of (await must('GET', '/api/v1/provisioning/alert-rules')).filter((x) => TEST.test(x.title))) {
    await call('DELETE', `/api/v1/provisioning/alert-rules/${rule.uid}`);
    say(`Removed the alert rule "${rule.title}" a run left.`);
  }
  for (const d of (await must('GET', '/api/search?type=dash-db&limit=5000')).filter((x) => TEST.test(x.title))) {
    await call('DELETE', `/api/dashboards/uid/${d.uid}`);
    say(`Removed the dashboard "${d.title}" a run left.`);
  }
  for (const f of (await must('GET', '/api/folders?limit=1000')).filter((x) => TEST.test(x.title))) {
    await call('DELETE', `/api/folders/${f.uid}?forceDeleteRules=true`);
    say(`Removed the folder "${f.title}" a run left.`);
  }
  for (const a of ((await call('GET', '/api/annotations?limit=1000')).json || []).filter((x) => TEST.test(x.text || ''))) {
    await call('DELETE', `/api/annotations/${a.id}`);
    say(`Removed the annotation "${a.text}" a run left.`);
  }
  // Deleted alert rules, kept by the app one per delete: deleted for good.
  const deleted = await call('GET', '/api/ruler/grafana/api/v1/rules/?deleted=true');
  const kept = deleted.json ? Object.values(deleted.json).flat().flatMap((g) => g.rules || []).map((x) => x.grafana_alert || {}) : [];
  let purged = 0;
  for (const r of kept.filter((x) => TEST.test(x.title || '') && x.guid)) {
    if ((await call('DELETE', `/api/ruler/grafana/api/v1/trash/rule/guid/${r.guid}`)).status < 300) purged += 1;
  }
  if (purged) say(`Deleted for good ${purged} deleted alert rule(s) "Webship test …".`);

  // This pack's fixtures, each by its uid, over what is there.
  const dir = path.join(__dirname, '..', '..', 'tests', 'fixtures', 'dashboards');
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const dashboard = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    await must('POST', '/api/dashboards/db', { dashboard, overwrite: true });
    // Not a favourite of the admin's, as a scenario that stopped before it unmarked it may have left it.
    await call('DELETE', `/api/user/stars/dashboard/uid/${dashboard.uid}`);
  }
  say('The fixtures are in place.');

  // Deleted dashboards: one per uid in the app's history, which it keeps (no delete for good on either line).
  for (const v of ['v1', 'v1beta1']) {
    const t = await call('GET', `/apis/dashboard.grafana.app/${v}/namespaces/default/dashboards?labelSelector=${encodeURIComponent('grafana.app/get-trash=true')}`);
    if (t.status === 200 && t.json) {
      const names = (t.json.items || []).map((i) => i.metadata.name).filter((n) => /^webship-test-/.test(n));
      if (names.length) say(`The app keeps ${names.length} deleted dashboard(s) of the scenarios in its history, one per uid: ${names.join(', ')}.`);
      break;
    }
  }
}

ready().then(() => process.exit(0), (e) => {
  console.error(`The site's first run stopped: ${e.message}`);
  process.exit(1);
});
