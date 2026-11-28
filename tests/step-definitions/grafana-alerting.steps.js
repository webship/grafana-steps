'use strict';

// Alert rules: the state of one, as the app's list shows it once the app's own API says it, and its delete, with the
// deleted rule the app keeps for it deleted for good (it keeps one per delete until then). A rule is made from its
// JSON by the step of grafana-content, and its list read there too.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

/**
 * Check an alert rule's state (Normal, Pending, Firing): the app's own API says it first, at the rule's evaluations
 * (every 10 seconds for the rules the steps make), then the list (Alerting, Alert rules) shows the rule.
 *
 * Example #1: Then the alert rule "Webship test orders" should be firing
 * Example #2: Then the alert rule "Webship test orders" should be normal
 * Example #3: And the alert rule "Webship test stock" should be pending
 * Example #4: And the alert rule "Webship test orders" should be firing
 * Example #5: Then the alert rule "Webship test stock" should be normal
 */
Then(/^the alert rule "([^"]*)" should be (firing|normal|pending)$/, async function (title, want) {
  const page = this.page;
  if ((await h.ruleState(this, title)) === null) throw h.failure(page, `No alert rule titled "${title}".`);
  const state = await h.until(() => h.ruleState(this, title), (s) => s === want, h.WAIT.alert);
  if (state !== want) throw h.failure(page, `Expected the alert rule "${title}" to be ${want}, but the app says ${state || 'nothing yet'}.`);
  await h.openRuleList(this, title);
  const listed = h.content(page).getByText(title, { exact: true }).first();
  if (!(await h.until(() => listed.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `The app says the alert rule "${title}" is ${want}, but its list does not show it.`);
});

/**
 * Delete an alert rule through the app's HTTP API, then delete for good the deleted rule the app keeps for it and its
 * state history (the annotations the app wrote at its state's changes), so that runs leave nothing behind; the steps'
 * folder goes once it holds no rule.
 *
 * Example #1: When I delete the alert rule "Webship test orders"
 * Example #2: When we delete the alert rule "Webship test orders"
 * Example #3: And I delete the alert rule "Webship test stock"
 * Example #4: Then I delete the alert rule "Webship test orders"
 * Example #5: When I delete the alert rule "Webship test stock"
 */
When(/^(?:I |we )?delete the alert rule "([^"]*)"$/, async function (title) {
  const rules = ((await h.api(this, 'GET', '/api/v1/provisioning/alert-rules')).json || []);
  const mine = rules.filter((x) => x.title === title);
  if (!mine.length) throw h.failure(this.page, `No alert rule titled "${title}".`);
  for (const rule of mine) {
    const d = await h.api(this, 'DELETE', `/api/v1/provisioning/alert-rules/${rule.uid}`);
    if (d.status >= 300) throw h.failure(this.page, `The app did not delete the alert rule "${title}": ${d.status} ${d.text.slice(0, 160)}.`);
  }
  await h.purgeDeletedRules(this, title);
  if (!rules.some((x) => x.folderUID === h.ALERTS.folder.uid && x.title !== title)) await h.api(this, 'DELETE', `/api/folders/${h.ALERTS.folder.uid}`);
  // The rule's state history: the app writes an annotation at each change of its state, and may write one more a
  // moment after the delete. They go too, until none comes for two seconds (six at most).
  const end = Date.now() + 6000;
  let quiet = null;
  while (Date.now() < end) {
    const r = await h.api(this, 'GET', '/api/annotations?type=alert&limit=1000');
    const found = (r.json || []).filter((a) => (a.tags || []).includes(`alertname:${title}`) || String(a.text || '').startsWith(`${title} {`));
    for (const a of found) await h.api(this, 'DELETE', `/api/annotations/${a.id}`);
    if (found.length) quiet = null;
    else if (quiet === null) quiet = Date.now();
    else if (Date.now() - quiet >= 2000) break;
    await h.sleep(500);
  }
});
