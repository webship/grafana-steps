'use strict';

// What the scenarios make and look for: a dashboard or an alert rule made from its JSON through the app's HTTP API
// (as a provisioning file makes one), and the app's own lists of data sources, dashboards and alert rules, read by a
// name the way a person reads them.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

/**
 * Make a dashboard or an alert rule from its JSON, through the app's HTTP API, under the title the step gives:
 *   - a dashboard: its JSON keeps a "uid" of its own, so a run repeated replaces it (and the app's history of deleted
 *     dashboards keeps one entry for it);
 *   - an alert rule: its "condition" and its "data", as the provisioning API takes them; it goes in the steps' own
 *     folder ("Webship test alerts") and group, evaluated every 10 seconds; one of the same title is replaced.
 *
 * Example #1: Given I make the dashboard "Webship test copy" from this JSON:
 * Example #2: When we make the alert rule "Webship test orders" from this JSON:
 * Example #3: And I make the dashboard "Webship test totals" from this JSON:
 * Example #4: Given I make the alert rule "Webship test stock" from this JSON:
 * Example #5: When I make the dashboard "Webship test summary" from this JSON:
 */
When(/^(?:I |we )?make the (dashboard|alert rule) "([^"]*)" from this JSON:$/, async function (kind, title, json) {
  let parsed;
  try { parsed = JSON.parse(json); } catch (e) { throw h.failure(this.page, `The JSON of the ${kind} "${title}" does not parse: ${e.message}.`); }
  if (kind === 'dashboard') await h.makeDashboard(this, title, parsed);
  else await h.makeAlertRule(this, title, parsed);
});

// How each list is read: its page opened, and whether it shows a name.
const LISTS = {
  'data sources': {
    open: (world) => world.page.goto(h.url(world, '/connections/datasources')),
    shows: (page, name) => h.content(page).getByRole('link', { name, exact: true }),
  },
  dashboards: {
    open: (world, name) => world.page.goto(h.url(world, `/dashboards?query=${encodeURIComponent(name)}`)),
    shows: (page, name) => h.listRow(page, name),
  },
  'alert rules': {
    open: (world, name) => h.openRuleList(world, name),
    shows: (page, name) => h.content(page).getByText(name, { exact: true }),
  },
};

/**
 * Check one of the app's lists for a name, as its page shows it: the data sources (Connections, Data sources), the
 * dashboards (Dashboards, searched for the title) or the alert rules (Alerting, Alert rules, searched for the title).
 *
 * Example #1: Then the dashboards should list "Webship shop"
 * Example #2: Then the data sources should not list "Webship test data"
 * Example #3: And the alert rules should list "Webship test orders"
 * Example #4: And the dashboards should not list "Webship test copy"
 * Example #5: Then the data sources should list "TestData"
 */
Then(/^the (data sources|dashboards|alert rules) should (not )?list "([^"]*)"$/, async function (which, not, name) {
  const page = this.page;
  const list = LISTS[which];
  await list.open(this, name);
  await h.content(page).waitFor({ timeout: h.WAIT.page });
  const shows = async () => (await list.shows(page, name).count()) > 0;
  if (!not) {
    if (!(await h.until(shows, Boolean, h.WAIT.page))) throw h.failure(page, `Expected the ${which} to list "${name}", but the list does not show it.`);
    return;
  }
  // The page draws its list after its own requests: a name it does not show is read once they are answered, and for
  // two seconds after.
  await page.waitForLoadState('networkidle', { timeout: h.WAIT.page }).catch(() => {});
  if (await h.until(shows, Boolean, 2000)) throw h.failure(page, `Expected the ${which} not to list "${name}", but the list shows it.`);
});
