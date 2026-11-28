'use strict';

// The app's HTTP API with no browser page: signed in to it with an account's basic authentication, its health,
// annotations made, read and deleted on a dashboard, and a dashboard by its uid.

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

/**
 * Sign in to the app's HTTP API as an account of worldParameters.users: the later API steps of the scenario send its
 * basic authentication; the app answers who it is (/api/user).
 *
 * Example #1: Given I am signed in to the observability platform's API as "admin"
 * Example #2: Given we are signed in to the observability platform's API as "admin"
 * Example #3: And I am signed in to the observability platform's API as "admin"
 * Example #4: Given I am signed in to the observability platform's API as "admin"
 * Example #5: And we are signed in to the observability platform's API as "admin"
 */
Given(/^(?:I am |we are )signed in to the observability platform's API as "([^"]*)"$/, async function (handle) {
  const who = h.account(this, handle);
  const r = await h.api(this, 'GET', '/api/user', undefined, who);
  if (r.status !== 200) throw h.failure(this.page, `The account "${handle}" was not signed in to the API: it answered ${r.status}.`);
  this.grafanaApi = who;
});

/**
 * Check what the app's own health check (/api/health) says of its database ("ok").
 *
 * Example #1: Then the observability platform's database should be "ok"
 * Example #2: And the observability platform's database should be "ok"
 * Example #3: Then the observability platform's database should be "ok"
 * Example #4: And the observability platform's database should be "ok"
 * Example #5: Then the observability platform's database should be "ok"
 */
Then(/^the observability platform's database should be "([^"]*)"$/, async function (want) {
  const r = await h.api(this, 'GET', '/api/health');
  const said = r.json && r.json.database;
  if (said !== want) throw h.failure(this.page, `Expected the app's health to say its database is "${want}", but it says "${said || r.status}".`);
});

/**
 * Make an annotation on a dashboard, by the dashboard's uid, at this moment; or delete the dashboard's annotations of
 * that text. Through the API.
 *
 * Example #1: When I make the annotation "Webship test deploy" on the dashboard "webship-shop"
 * Example #2: When we delete the annotation "Webship test deploy" on the dashboard "webship-shop"
 * Example #3: And I make the annotation "Webship test restock" on the dashboard "webship-shop"
 * Example #4: Then I delete the annotation "Webship test restock" on the dashboard "webship-shop"
 * Example #5: Given I make the annotation "Webship test sale" on the dashboard "webship-shop"
 */
When(/^(?:I |we )?(make|delete) the annotation "([^"]*)" on the dashboard "([a-z0-9_-]+)"$/, async function (which, text, uid) {
  if (which === 'make') {
    const r = await h.api(this, 'POST', '/api/annotations', { dashboardUID: uid, time: Date.now(), text, tags: ['webship'] });
    if (r.status >= 300) throw h.failure(this.page, `The app did not make the annotation "${text}" on the dashboard "${uid}": ${r.status} ${r.text.slice(0, 160)}.`);
    return;
  }
  const r = await h.api(this, 'GET', `/api/annotations?dashboardUID=${encodeURIComponent(uid)}&limit=500`);
  const mine = (r.json || []).filter((a) => a.text === text);
  if (!mine.length) throw h.failure(this.page, `The dashboard "${uid}" has no annotation "${text}".`);
  for (const a of mine) await h.api(this, 'DELETE', `/api/annotations/${a.id}`);
});

/**
 * Check a dashboard's annotations, by the dashboard's uid, for one by its text, through the API.
 *
 * Example #1: Then the dashboard "webship-shop" should have the annotation "Webship test deploy"
 * Example #2: Then the dashboard "webship-shop" should not have the annotation "Webship test deploy"
 * Example #3: And the dashboard "webship-shop" should have the annotation "Webship test restock"
 * Example #4: And the dashboard "webship-shop" should not have the annotation "Webship test restock"
 * Example #5: Then the dashboard "webship-shop" should have the annotation "Webship test sale"
 */
Then(/^the dashboard "([a-z0-9_-]+)" should (not )?have the annotation "([^"]*)"$/, async function (uid, not, text) {
  const r = await h.api(this, 'GET', `/api/annotations?dashboardUID=${encodeURIComponent(uid)}&limit=500`);
  const has = (r.json || []).some((a) => a.text === text);
  if (has === Boolean(not)) {
    throw h.failure(this.page, not ? `Expected the dashboard "${uid}" not to have the annotation "${text}", but it has.` : `Expected the dashboard "${uid}" to have the annotation "${text}", but it has none of that text.`);
  }
});

/**
 * Check a dashboard's title by its uid, through the API.
 *
 * Example #1: Then the dashboard "webship-shop" should be titled "Webship shop"
 * Example #2: And the dashboard "webship-test-copy" should be titled "Webship test copy"
 * Example #3: Then the dashboard "webship-shop" should be titled "Webship shop"
 * Example #4: And the dashboard "webship-shop" should be titled "Webship shop"
 * Example #5: Then the dashboard "webship-test-copy" should be titled "Webship test copy"
 */
Then(/^the dashboard "([a-z0-9_-]+)" should be titled "([^"]*)"$/, async function (uid, title) {
  const r = await h.api(this, 'GET', `/api/dashboards/uid/${encodeURIComponent(uid)}`);
  if (r.status === 404) throw h.failure(this.page, `No dashboard has the uid "${uid}".`);
  const got = r.json && r.json.dashboard && r.json.dashboard.title;
  if (got !== title) throw h.failure(this.page, `Expected the dashboard "${uid}" to be titled "${title}", but it is titled "${got}".`);
});
