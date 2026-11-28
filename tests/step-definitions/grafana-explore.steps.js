'use strict';

// Explore: a query of the default data source run on its page, the way a person runs one, and its result table read.
// The steps read TestData's scenarios, which give the same values at every run ("CSV Metric Values" takes them in
// "String Input").

const { When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

// TestData's scenario select: "Test Data Query scenario select" on 13.3, "Scenario" on 12.4.
const scenarioSelect = (page) => h.content(page).getByRole('combobox', { name: /^(Test Data Query scenario select|Scenario)$/ }).first();

// Explore's result table: a region "Table".
const resultTable = (page) => h.content(page).getByRole('region', { name: 'Table', exact: true }).first();

/**
 * Run a query of TestData (the default data source) in Explore: its scenario by the words its select shows, the values
 * it takes (its "String Input"), then "Run query"; wait for its result table.
 *
 * Example #1: When I run the "CSV Metric Values" query with "7,8,42" in Explore
 * Example #2: When we run the "CSV Metric Values" query with "1,2,3" in Explore
 * Example #3: And I run the "CSV Metric Values" query with "7,8,42" in Explore
 * Example #4: Given I run the "CSV Metric Values" query with "10,20" in Explore
 * Example #5: When I run the "CSV Metric Values" query with "5" in Explore
 */
When(/^(?:I |we )?run the "([^"]*)" query with "([^"]*)" in Explore$/, async function (scenario, input) {
  const page = this.page;
  await page.goto(h.url(this, '/explore'));
  const select = scenarioSelect(page);
  if (!(await h.until(() => select.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, 'Explore shows no scenario select: is TestData the default data source?');
  await select.click();
  await select.fill(scenario);
  const option = page.getByRole('option', { name: scenario, exact: true }).first();
  if (!(await h.until(() => option.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `Explore offers no scenario "${scenario}".`);
  await option.click();
  const box = h.content(page).getByRole('textbox', { name: 'String Input', exact: true }).first();
  if (!(await h.until(() => box.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `The query "${scenario}" takes no values ("String Input").`);
  await box.fill(input);
  await box.press('Tab');
  await h.content(page).getByRole('button', { name: 'Run query', exact: true }).first().click();
  const rows = await h.until(() => h.tableRows(resultTable(page)), (r) => (r || []).length > 1, h.WAIT.panel);
  if (!((rows || []).length > 1)) throw h.failure(page, `The query "${scenario}" showed no result table.`);
});

/**
 * Check Explore's result table for a value, in one of its cells, the way a person reads it.
 *
 * Example #1: Then the query's table should show "42"
 * Example #2: And the query's table should show "7"
 * Example #3: Then the query's table should show "8"
 * Example #4: And the query's table should show "42"
 * Example #5: Then the query's table should show "3"
 */
Then(/^the query's table should show "([^"]*)"$/, async function (value) {
  const page = this.page;
  const has = (rows) => (rows || []).some((cells) => cells.includes(value));
  const rows = await h.until(() => h.tableRows(resultTable(page)), has, h.WAIT.panel);
  if (!has(rows)) {
    throw h.failure(page, `Expected the query's table to show "${value}", but its rows are ${(rows || []).length ? rows.slice(0, 8).map((c) => `"${c.join(' ')}"`).join(', ') : 'none'}.`);
  }
});
