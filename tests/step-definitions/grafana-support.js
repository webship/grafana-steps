'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions. It holds the plumbing the steps use and that a project can
// require for its own steps: how a panel, a table, the time picker, a variable, a row of the dashboards' list, Explore's
// result and an alert rule are found the way a person reads them, how the app's own HTTP API is asked, and how the
// steps wait for what the app shows.
//
// Grafana draws its pages in the browser from its HTTP API. A dashboard's panel is a region named by its title, filled
// once its query ran; the time range and the variables are in the address, and change the panels without a page load.
// The steps wait for what the page shows (a panel's text, a table's row, a dialog shown and gone) and, where the page
// shows a state the app computes on its own time (an alert rule's evaluations), for the app's own API to say it first.
//
// Two release lines are read, 13.3 and 12.4. They differ where noted:
//   - the data source types: a button "<type>" on 13.3, "Add new data source <type>" on 12.4;
//   - the time picker: a dialog "Time range picker" on 13.3, an overlay without a dialog's role on 12.4: a quick range
//     is picked by its words within the picker;
//   - Explore: TestData's scenario select is "Test Data Query scenario select" on 13.3, "Scenario" on 12.4; 13.3's
//     Explore page holds two "main" elements, so the steps read the page's content (#pageContent);
//   - the Delete dialog's words; both ask to type "Delete";
//   - the alert rules' list: List by default on 13.3, Grouped on 12.4: the steps ask for the List view (view=list),
//     which shows each rule on 13.3 and a section per folder on 12.4, closed: the steps open it;
//   - a deleted dashboard: 13.3 lists it in "Recently deleted" (Restore only), 12.4 keeps it without a page; both keep
//     one entry per uid, and neither deletes it for good. A deleted alert rule: both keep each one, and delete it for
//     good through the API (the steps do, for the ones they delete).
//
// Everything builds on webship-js's own helpers (`failure`), so the steps fail the way the core webship-js steps do.

const webship = require('webship-js/tests/step-definitions/webship');

// What to check when a step fails, by what the failure is about: every failure of this pack carries a hint, its own
// when the step gives one, else the one of its subject.
const HINTS = [
  [/alert rule/, 'alert rules are listed in Alerting, Alert rules (/alerting/list) by their title; the app evaluates each at its group\'s interval, and its state (Normal, Pending, Firing) follows; the API says it first (/api/prometheus/grafana/api/v1/rules).'],
  [/data source/, 'data sources are listed in Connections, Data sources (/connections/datasources) by their name; "Save & test" asks the app to test one ("Data source is working").'],
  [/time range|variable/, 'a dashboard\'s time range is the button "Time range selected: …" of its toolbar; a variable is a combobox named by the variable, before the panels; both are in the address (from=, to=, var-<name>=).'],
  [/table|panel/, 'a panel is a region named by its title; it shows its value once its query ran, and a table panel a grid whose rows are named by their cells in order ("north 12").'],
  [/favourite|favorite/, 'the open dashboard\'s favourite is the button \'Mark "<title>" as favorite\' (or "Unmark …") beside its name at the top of the page.'],
  [/annotation|health|API|uid/, 'the HTTP API answers at /api/ with the account\'s basic authentication: sign in to it first; a dashboard is named by its uid there.'],
  [/dashboard/, 'dashboards are listed in Dashboards (/dashboards) by their title, with a search box ("Search for dashboards and folders"); a dashboard\'s page is /d/<uid>/<slug>.'],
  [/query|Explore/, 'Explore (/explore) runs a query of the default data source: TestData\'s scenario is chosen in its select ("CSV Metric Values" takes its values in "String Input"); "Run query" shows its Graph and its Table.'],
  [/sign|account|login/, 'the account is named by its handle in worldParameters.users of cucumber.js, its password from the environment (GRAFANA_ADMIN_PASSWORD); signed in, the app shows its Profile button; signed out, its login page (/login).'],
];

function failure(page, message, details) {
  const info = { ...(details || {}) };
  if (!info.hint) {
    const found = HINTS.find(([re]) => re.test(message));
    info.hint = found ? found[1] : 'names are read the way a person reads them: check the spelling, and that the page shows it.';
  }
  return webship.failure(page, message, info);
}

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
const WAIT = {
  page: 30000,     // a page of the app to show what it is for (it is drawn after its scripts)
  panel: 20000,    // a panel to run its query and show its result
  dialog: 10000,   // a dialog or a picker to be shown or gone
  alert: 40000,    // an alert rule to take a state (its group's interval, 10 s, then its evaluation)
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const esc = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (text) => String(text || '').replace(/\s+/g, ' ').trim();

// Poll `read` until `ok` holds for what it returns, or the budget is spent: the last value either way.
async function until(read, ok, ms) {
  const end = Date.now() + ms;
  const once = () => Promise.resolve().then(read).catch(() => undefined);
  let value = await once();
  while (!ok(value) && Date.now() < end) {
    await sleep(250);
    value = await once();
  }
  return value;
}

// The address of the app, and of a page of it, from the launch URL of the run.
function base(world) {
  return String((world.parameters && world.parameters.launchUrl) || '').replace(/\/+$/, '');
}
const url = (world, path) => base(world) + path;

// The account a scenario names, from worldParameters.users.
function account(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const user = users[handle];
  if (!user) {
    throw failure(world.page, `No account "${handle}" in worldParameters.users.`, {
      hint: `name an account of worldParameters.users in cucumber.js (${Object.keys(users).map((u) => `"${u}"`).join(', ') || 'none there'}).`,
    });
  }
  if (!user.password) {
    throw failure(world.page, `The account "${handle}" has no password.`, {
      hint: 'its password comes from the environment: set GRAFANA_ADMIN_PASSWORD (worldParameters.users of cucumber.js reads it).',
    });
  }
  return { username: user.username || handle, password: user.password };
}

// One call to the app's HTTP API with an account's basic authentication (the one the scenario signed in to the API
// with, else "admin" of worldParameters.users): its status and its answer (JSON when it is).
async function api(world, method, path, body, who) {
  const user = who || world.grafanaApi || account(world, 'admin');
  const res = await world.page.request.fetch(url(world, path), {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${user.username}:${user.password}`).toString('base64')}`,
      'Content-Type': 'application/json',
      // What the steps make through the provisioning API stays editable in the app's pages.
      'X-Disable-Provenance': 'true',
    },
    data: body === undefined ? undefined : JSON.stringify(body),
    failOnStatusCode: false,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status(), json, text };
}

// The page's own content: 13.3's Explore holds two "main" elements, the page's and its own.
const content = (page) => page.locator('#pageContent').first();

// Signed in, the app shows its Profile button; signed out, its login page.
const profileButton = (page) => page.getByRole('button', { name: 'Profile', exact: true });
const logInButton = (page) => page.getByRole('button', { name: 'Log in', exact: true });

// Which of the two the page shows, waited for.
async function signedState(page, ms = WAIT.page) {
  return until(async () => {
    if (await profileButton(page).isVisible()) return 'in';
    if (await logInButton(page).isVisible()) return 'out';
    return '';
  }, Boolean, ms);
}

// A panel of the open dashboard, by its title: a region named by it.
const panel = (page, title) => page.getByRole('region', { name: title, exact: true }).first();

// The text a panel shows, words collapsed ('' while it has none).
async function panelText(page, title) {
  return words(await panel(page, title).innerText({ timeout: 2000 }).catch(() => ''));
}

// The rows of a table (a table panel's, Explore's), each as the list of its cells' words (its grid cells), so a row is
// read by what it shows.
async function tableRows(table) {
  const rows = await table.getByRole('row').evaluateAll((els) => els.map((row) => {
    const cells = [...row.querySelectorAll('[role="gridcell"], [role="cell"], [role="columnheader"]')];
    return (cells.length ? cells.map((c) => c.innerText) : String(row.innerText).split(/\t|\n/)).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  })).catch(() => []);
  return rows.filter((cells) => cells.length);
}

// A dashboard by its title, through the app's own search (its uid and its address).
async function dashboardNamed(world, title) {
  const r = await api(world, 'GET', `/api/search?type=dash-db&query=${encodeURIComponent(title)}`);
  const found = (r.json || []).filter((d) => d.title === title);
  if (found.length !== 1) {
    throw failure(world.page, found.length ? `${found.length} dashboards are titled "${title}".` : `No dashboard is titled "${title}".`);
  }
  return found[0];
}

// The favourite button of the open dashboard, and the title it names.
const favouriteButton = (page) => page.getByRole('button', { name: /^(Mark|Unmark) ".*" as favorite$/ }).first();
async function openDashboardTitle(page, ms = WAIT.page) {
  const label = await favouriteButton(page).getAttribute('aria-label', { timeout: ms }).catch(() => null);
  const m = label && label.match(/^(?:Mark|Unmark) "(.*)" as favorite$/);
  return m ? m[1] : null;
}

// The time range the toolbar says ("Last 6 hours"), and the time picker opened from it: 13.3's dialog, 12.4's overlay
// (found by its quick ranges' search box).
const timeRangeButton = (page) => page.getByRole('button', { name: /^Time range selected:/ }).first();
async function timeRange(page) {
  return String((await timeRangeButton(page).getAttribute('aria-label', { timeout: 2000 }).catch(() => '')) || '').replace(/^Time range selected: /, '');
}
async function openTimePicker(page) {
  await timeRangeButton(page).click();
  const shown = await until(async () => {
    const dialog = page.getByRole('dialog', { name: 'Time range picker' });
    if (await dialog.isVisible()) return dialog;
    const search = page.getByPlaceholder(/Search quick ranges/i).first();
    if (await search.isVisible()) return page.locator('body');
    return null;
  }, Boolean, WAIT.dialog);
  if (!shown) throw failure(page, 'The time picker did not open.');
  return shown;
}

// A row of the dashboards' list, by the title it shows.
const listRow = (page, title) => content(page).getByRole('row', { name: new RegExp(`^${esc(title)}( |$)`) });

// The row stays the same element of the page for the time given: the list is not being drawn again under it. False
// when it is still being drawn again once the page's budget is spent.
async function steady(row, ms = 500) {
  const end = Date.now() + WAIT.page;
  while (Date.now() < end) {
    const before = await row.elementHandle({ timeout: WAIT.dialog }).catch(() => null);
    if (before) {
      await sleep(ms);
      const after = await row.elementHandle({ timeout: 1000 }).catch(() => null);
      if (after && await after.evaluate((el, other) => el === other && el.isConnected, before).catch(() => false)) return true;
    } else {
      await sleep(100);
    }
  }
  return false;
}

// A checkbox of a row of a list: a hidden input under a span that takes the clicks, so its label is clicked, as a
// person's click on the box lands there. A list is drawn again while its requests come back, and a row drawn again
// forgets a click made on the one before it. So each try waits for the page's requests to be answered and for the row
// to stay the same element, clicks, then reads the box; when it is not ticked, the next try waits all of that again,
// three tries at most. Says whether the box is ticked, and in how many tries.
async function tick(row) {
  const page = row.page();
  const box = row.getByRole('checkbox').first();
  let tries = 0;
  while (tries < 3) {
    if (await box.isChecked().catch(() => false)) return { ticked: true, tries };
    tries += 1;
    await page.waitForLoadState('networkidle', { timeout: WAIT.page }).catch(() => {});
    await steady(row);
    await box.evaluate((input) => (input.closest('label') || input.parentElement).click()).catch(() => {});
    if (await until(() => box.isChecked(), Boolean, WAIT.dialog / 2)) return { ticked: true, tries };
  }
  return { ticked: false, tries };
}

// The folder and the group the steps keep their alert rules in, and how often the app evaluates them (seconds).
const ALERTS = { folder: { uid: 'webship-test-alerts', title: 'Webship test alerts' }, group: 'webship-test', interval: 10 };

// An alert rule made from its JSON through the provisioning API, in the steps' folder and group; one of the same
// title is replaced; the group is evaluated every 10 seconds.
async function makeAlertRule(world, title, rule) {
  if (!rule.condition || !Array.isArray(rule.data)) throw failure(world.page, `The JSON of the alert rule "${title}" needs its "condition" and its "data".`);
  const { folder, group, interval } = ALERTS;
  if ((await api(world, 'GET', `/api/folders/${folder.uid}`)).status === 404) await api(world, 'POST', '/api/folders', folder);
  for (const old of ((await api(world, 'GET', '/api/v1/provisioning/alert-rules')).json || []).filter((x) => x.title === title)) {
    await api(world, 'DELETE', `/api/v1/provisioning/alert-rules/${old.uid}`);
  }
  const made = await api(world, 'POST', '/api/v1/provisioning/alert-rules', {
    for: '0s', noDataState: 'NoData', execErrState: 'Error', ...rule, title, ruleGroup: group, folderUID: folder.uid,
  });
  if (made.status >= 300) throw failure(world.page, `The app did not make the alert rule "${title}": ${made.status} ${made.text.slice(0, 160)}.`);
  const g = await api(world, 'GET', `/api/v1/provisioning/folder/${folder.uid}/rule-groups/${group}`);
  if (g.status === 200 && g.json && g.json.interval !== interval) {
    await api(world, 'PUT', `/api/v1/provisioning/folder/${folder.uid}/rule-groups/${group}`, { ...g.json, interval });
  }
}

// A dashboard made from its JSON through the API, over the one of its uid.
async function makeDashboard(world, title, dashboard) {
  if (!dashboard.uid) throw failure(world.page, `The JSON of the dashboard "${title}" has no "uid": give it one of its own, so a run repeated replaces it.`);
  const body = { ...dashboard, title };
  delete body.id;
  const r = await api(world, 'POST', '/api/dashboards/db', { dashboard: body, overwrite: true });
  if (r.status >= 300) throw failure(world.page, `The app did not make the dashboard "${title}": ${r.status} ${r.text.slice(0, 160)}.`);
}

// Delete for good the alert rules the app keeps after they were deleted, the ones titled as given: both lines keep a
// deleted rule (one per delete), and delete it for good at its own trash address.
async function purgeDeletedRules(world, title) {
  const r = await api(world, 'GET', '/api/ruler/grafana/api/v1/rules/?deleted=true');
  if (r.status !== 200 || !r.json) return 0;
  const rules = Object.values(r.json).flat().flatMap((group) => group.rules || []).map((x) => x.grafana_alert || {});
  let purged = 0;
  for (const rule of rules.filter((x) => x.title === title && x.guid)) {
    const d = await api(world, 'DELETE', `/api/ruler/grafana/api/v1/trash/rule/guid/${rule.guid}`);
    if (d.status < 300) purged += 1;
  }
  return purged;
}

// The alert rules' list (its List view), searched for a title, with its sections open: 13.3 shows each rule in it,
// 12.4 a folder's rules once the folder's section is open (its toggle, the button before the folder's name, which has
// no name of its own). Once the page's requests are answered, every closed section is opened.
async function openRuleList(world, title) {
  const page = world.page;
  await page.goto(url(world, `/alerting/list?view=list&search=${encodeURIComponent(title)}`));
  await content(page).waitFor({ timeout: WAIT.page });
  await page.waitForLoadState('networkidle', { timeout: WAIT.page }).catch(() => {});
  for (let round = 0; round < 3; round += 1) {
    const closed = content(page).locator('[data-testid="rule-group-header"]').getByRole('button', { expanded: false });
    const count = await closed.count();
    if (!count) break;
    for (let i = 0; i < count; i += 1) await closed.first().click({ timeout: WAIT.dialog }).catch(() => {});
  }
}

// An alert rule's state as the app's own API says it (normal, pending, firing; '' before its first evaluation; null
// when there is no such rule).
async function ruleState(world, title) {
  const r = await api(world, 'GET', '/api/prometheus/grafana/api/v1/rules');
  const groups = (r.json && r.json.data && r.json.data.groups) || [];
  const rule = groups.flatMap((g) => g.rules || []).find((x) => x.name === title);
  if (!rule) return null;
  const state = String(rule.state || '').toLowerCase();
  return state === 'inactive' ? 'normal' : state;
}

module.exports = {
  HINTS, failure, WAIT, sleep, esc, words, until, base, url, account, api, content, profileButton, logInButton,
  signedState, panel, panelText, tableRows, dashboardNamed, favouriteButton, openDashboardTitle, timeRangeButton,
  timeRange, openTimePicker, listRow, steady, tick, ALERTS, makeAlertRule, makeDashboard, purgeDeletedRules, openRuleList,
  ruleState,
};
