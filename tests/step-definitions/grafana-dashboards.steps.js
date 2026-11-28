'use strict';

// Dashboards: opened by their title, read by their panels (a panel is a region named by its title), their time range
// and their variables set and read, marked as a favourite, and deleted from the list. A dashboard keeps its uid, so
// the app's history of deleted dashboards keeps one entry for it.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

// The title the open dashboard shows, else a failure naming what the step needs.
async function openTitle(world, step) {
  const title = await h.openDashboardTitle(world.page);
  if (!title) throw h.failure(world.page, `Expected a dashboard to be open to ${step}, but the page shows none.`);
  return title;
}

/**
 * Open a dashboard by its title, the way a person does: Dashboards, its search, the dashboard's link; wait for its
 * page.
 *
 * Example #1: When I open the observability platform's dashboard "Webship shop"
 * Example #2: When we open the observability platform's dashboard "Webship shop"
 * Example #3: Given I open the observability platform's dashboard "Webship test copy"
 * Example #4: And I open the observability platform's dashboard "Webship shop"
 * Example #5: When I open the observability platform's dashboard "Webship test totals"
 */
When(/^(?:I |we )?open the observability platform's dashboard "([^"]*)"$/, async function (title) {
  const page = this.page;
  await page.goto(h.url(this, `/dashboards?query=${encodeURIComponent(title)}`));
  const link = h.listRow(page, title).first().getByRole('link', { name: title, exact: true }).first();
  if (!(await h.until(() => link.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `No dashboard titled "${title}" in the dashboards' search.`);
  await link.click();
  const shown = await h.until(() => h.openDashboardTitle(page, 2000), (t) => t === title, h.WAIT.page);
  if (shown !== title) throw h.failure(page, `Expected the dashboard "${title}" to open, but the page shows ${shown ? `"${shown}"` : 'none'}.`);
});

/**
 * Check what a panel of the open dashboard shows, by the panel's title: its words contain the text, once its query ran.
 *
 * Example #1: Then the panel "Orders today" should show "42"
 * Example #2: And the panel "Selected region" should show "south"
 * Example #3: Then the panel "Orders by region" should show "north"
 * Example #4: And the panel "Orders today" should show "42"
 * Example #5: Then the panel "Selected region" should show "north"
 */
Then(/^the panel "([^"]*)" should show "([^"]*)"$/, async function (title, text) {
  const page = this.page;
  if (!(await h.until(() => h.panel(page, title).isVisible(), Boolean, h.WAIT.page))) {
    throw h.failure(page, `No panel titled "${title}" on the open dashboard.`);
  }
  const shown = await h.until(() => h.panelText(page, title), (t) => (t || '').includes(text), h.WAIT.panel);
  if (!(shown || '').includes(text)) throw h.failure(page, `Expected the panel "${title}" to show "${text}", but it shows "${shown || ''}".`);
});

/**
 * Check a table panel of the open dashboard for a row, by the row's cells in order, the way a person reads them
 * ("north 12").
 *
 * Example #1: Then the table "Orders by region" should have the row "north 12"
 * Example #2: And the table "Orders by region" should have the row "south 30"
 * Example #3: Then the table "Orders by region" should have the row "east 7"
 * Example #4: And the table "Orders by region" should have the row "north 12"
 * Example #5: Then the table "Orders by region" should have the row "south 30"
 */
Then(/^the table "([^"]*)" should have the row "([^"]*)"$/, async function (title, cells) {
  const page = this.page;
  const want = h.words(cells);
  if (!(await h.until(() => h.panel(page, title).isVisible(), Boolean, h.WAIT.page))) {
    throw h.failure(page, `No table titled "${title}" on the open dashboard.`);
  }
  const has = (rows) => (rows || []).some((c) => c.join(' ') === want);
  const rows = await h.until(() => h.tableRows(h.panel(page, title)), has, h.WAIT.panel);
  if (!has(rows)) {
    throw h.failure(page, `Expected the table "${title}" to have the row "${want}", but its rows are ${(rows || []).length ? rows.map((c) => `"${c.join(' ')}"`).join(', ') : 'none'}.`);
  }
});

/**
 * Set the time range of the open page (a dashboard, Explore) to one of its quick ranges, by the words the time picker
 * shows ("Last 24 hours"); wait for the toolbar to say it.
 *
 * Example #1: When I set the time range to "Last 24 hours"
 * Example #2: When we set the time range to "Last 7 days"
 * Example #3: And I set the time range to "Last 1 hour"
 * Example #4: Given I set the time range to "Last 6 hours"
 * Example #5: When I set the time range to "Last 30 days"
 */
When(/^(?:I |we )?set the time range to "([^"]*)"$/, async function (range) {
  const page = this.page;
  const picker = await h.openTimePicker(page);
  const option = picker.getByText(range, { exact: true }).first();
  if (!(await h.until(() => option.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `The time picker offers no quick range "${range}".`);
  await option.click();
  const said = await h.until(() => h.timeRange(page), (v) => v === range, h.WAIT.dialog);
  if (said !== range) throw h.failure(page, `Expected the time range "${range}", but the toolbar says "${said || ''}".`);
});

/**
 * Check the time range the toolbar of the open page says.
 *
 * Example #1: Then the time range should be "Last 24 hours"
 * Example #2: And the time range should be "Last 6 hours"
 * Example #3: Then the time range should be "Last 7 days"
 * Example #4: And the time range should be "Last 1 hour"
 * Example #5: Then the time range should be "Last 30 days"
 */
Then(/^the time range should be "([^"]*)"$/, async function (range) {
  const page = this.page;
  const said = await h.until(() => h.timeRange(page), (v) => v === range, h.WAIT.dialog);
  if (said !== range) throw h.failure(page, `Expected the time range to be "${range}", but the toolbar says ${said ? `"${said}"` : 'none'}.`);
});

/**
 * Set a variable of the open dashboard to one of its values, the way a person does: the variable's picker, then the
 * value; wait for the address to carry it (var-<name>=<value>).
 *
 * Example #1: When I set the variable "region" to "north"
 * Example #2: When we set the variable "region" to "east"
 * Example #3: And I set the variable "region" to "south"
 * Example #4: Given I set the variable "region" to "north"
 * Example #5: When I set the variable "region" to "east"
 */
When(/^(?:I |we )?set the variable "([^"]*)" to "([^"]*)"$/, async function (name, value) {
  const page = this.page;
  const picker = page.getByRole('combobox', { name, exact: true }).first();
  if (!(await h.until(() => picker.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `The open dashboard has no variable "${name}".`);
  await picker.click();
  const option = page.getByRole('option', { name: value, exact: true }).first();
  if (!(await h.until(() => option.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `The variable "${name}" offers no value "${value}".`);
  await option.click();
  const set = await h.until(() => new URL(page.url()).searchParams.get(`var-${name}`), (v) => v === value, h.WAIT.dialog);
  if (set !== value) throw h.failure(page, `Expected the variable "${name}" to be "${value}", but the address says "${set || ''}".`);
});

/**
 * Mark the open dashboard as a favourite, or take its mark off, with the button beside its title; wait for the button
 * to say it.
 *
 * Example #1: When I mark the dashboard as a favourite
 * Example #2: When I unmark the dashboard as a favourite
 * Example #3: And we mark the dashboard as a favourite
 * Example #4: And we unmark the dashboard as a favourite
 * Example #5: When I mark the dashboard as a favourite
 */
When(/^(?:I |we )?(mark|unmark) the dashboard as a favourite$/, async function (which) {
  const page = this.page;
  const title = await openTitle(this, `${which} it as a favourite`);
  const want = which === 'mark' ? `Unmark "${title}" as favorite` : `Mark "${title}" as favorite`;
  const button = h.favouriteButton(page);
  if ((await button.getAttribute('aria-label')) !== want) await button.click();
  const now = await h.until(() => h.favouriteButton(page).getAttribute('aria-label'), (v) => v === want, h.WAIT.dialog);
  if (now !== want) throw h.failure(page, `The favourite of "${title}" did not change: its button says "${now}".`);
});

/**
 * Check whether the open dashboard is a favourite, by the button beside its title.
 *
 * Example #1: Then the dashboard should be a favourite
 * Example #2: Then the dashboard should not be a favourite
 * Example #3: And the dashboard should be a favourite
 * Example #4: And the dashboard should not be a favourite
 * Example #5: Then the dashboard should be a favourite
 */
Then(/^the dashboard should (not )?be a favourite$/, async function (not) {
  const page = this.page;
  const title = await openTitle(this, 'read its favourite');
  const label = await h.favouriteButton(page).getAttribute('aria-label');
  const is = label === `Unmark "${title}" as favorite`;
  if (is === Boolean(not)) throw h.failure(page, not ? `Expected "${title}" not to be a favourite, but it is.` : `Expected "${title}" to be a favourite, but it is not.`);
});

/**
 * Delete a dashboard from the dashboards' list, the way a person does: its row's checkbox, "Delete", then the word
 * "Delete" typed as the app asks; wait for it to be gone. The app keeps it in its history of deleted dashboards, one
 * entry per uid (13.3 shows it in "Recently deleted").
 *
 * Example #1: When I delete the observability platform's dashboard "Webship test copy"
 * Example #2: When we delete the observability platform's dashboard "Webship test copy"
 * Example #3: And I delete the observability platform's dashboard "Webship test totals"
 * Example #4: Then I delete the observability platform's dashboard "Webship test copy"
 * Example #5: When I delete the observability platform's dashboard "Webship test summary"
 */
When(/^(?:I |we )?delete the observability platform's dashboard "([^"]*)"$/, async function (title) {
  const page = this.page;
  const found = await h.dashboardNamed(this, title);
  // The list's search answers first (13.3 asks its dashboard API's search, 12.4 /api/search), then the list is drawn.
  const searched = page.waitForResponse((r) => r.url().includes('/search?') && r.request().method() === 'GET', { timeout: h.WAIT.page }).catch(() => null);
  await page.goto(h.url(this, `/dashboards?query=${encodeURIComponent(title)}`));
  await searched;
  const row = h.listRow(page, title).first();
  if (!(await h.until(() => row.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `No dashboard titled "${title}" in the dashboards' search.`);
  // Its row is ticked once the list's requests are answered and the row is no longer drawn again (h.tick).
  const ticked = await h.tick(row);
  if (!ticked.ticked) {
    throw h.failure(page, `The checkbox of the dashboard "${title}" in the dashboards' list did not take the click (${ticked.tries} tries, each after the list's requests and with its row steady).`);
  }
  await h.content(page).getByRole('button', { name: 'Delete', exact: true }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Delete' });
  if (!(await h.until(() => dialog.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `The app asked nothing before deleting the dashboard "${title}".`);
  await dialog.getByRole('textbox').first().fill('Delete');
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  const gone = await h.until(async () => (await h.api(this, 'GET', `/api/dashboards/uid/${found.uid}`)).status === 404, Boolean, h.WAIT.page);
  if (!gone) throw h.failure(page, `The dashboard "${title}" is still there after its delete.`);
  if (!(await h.until(async () => !(await dialog.isVisible()), Boolean, h.WAIT.dialog))) throw h.failure(page, `The question before the delete of "${title}" stayed open.`);
});
