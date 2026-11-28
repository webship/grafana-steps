'use strict';

// Data sources: one added through the app's pages, tested by the app itself, deleted. A data source is named by its
// name; its type by the words of its card ("TestData"). The list of them is read by the step of grafana-content.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

const saveAndTest = (page) => page.getByRole('button', { name: /^Save (&|and) test$/ }).first();

// What the app's test of the data source says, once it says it (a status, or an alert when it fails).
async function testResult(page) {
  return h.until(async () => {
    const said = page.getByRole('status').or(page.getByRole('alert')).filter({ hasText: /working|error|fail|unable/i }).first();
    return h.words(await said.innerText({ timeout: 1000 }));
  }, Boolean, h.WAIT.page);
}

// The data source's own page, by its name: its address from the API, then the page.
async function openDataSource(world, name) {
  const r = await h.api(world, 'GET', `/api/datasources/name/${encodeURIComponent(name)}`);
  if (r.status !== 200 || !r.json) throw h.failure(world.page, `No data source is named "${name}".`);
  await world.page.goto(h.url(world, `/connections/datasources/edit/${r.json.uid}`));
  await saveAndTest(world.page).waitFor({ timeout: h.WAIT.page });
  return r.json;
}

/**
 * Add a data source through the app's pages, the way a person does: Connections, Add new data source, its type by the
 * words of its card, its name, then "Save & test"; wait for the app's test to say it works.
 *
 * Example #1: When I add the "TestData" data source named "Webship test data"
 * Example #2: When we add the "TestData" data source named "Webship test numbers"
 * Example #3: And I add the "TestData" data source named "Webship test data"
 * Example #4: Given I add the "TestData" data source named "Webship test data"
 * Example #5: When I add the "TestData" data source named "Webship test sample"
 */
When(/^(?:I |we )?add the "([^"]*)" data source named "([^"]*)"$/, async function (type, name) {
  const page = this.page;
  await page.goto(h.url(this, '/connections/datasources/new'));
  await page.getByPlaceholder('Filter by name or type').fill(type);
  // 13.3 names a type's button by its words, 12.4 "Add new data source <type>".
  const card = page.getByRole('button', { name: new RegExp(`^(Add new data source )?${h.esc(type)}$`) }).first();
  if (!(await h.until(() => card.isVisible(), Boolean, h.WAIT.page))) throw h.failure(page, `The data source type "${type}" is not among the types the app offers.`);
  await card.click();
  await page.waitForURL(/\/datasources\/edit\//, { timeout: h.WAIT.page });
  // Its name: 13.3 edits it in the page's title ("Edit title", the field, the title's own Save), 12.4 in a field of the
  // form (saved with it).
  const editTitle = h.content(page).getByRole('button', { name: 'Edit title', exact: true });
  const nameBox = h.content(page).getByRole('textbox', { name: 'Name', exact: true }).first();
  const where = await h.until(async () => {
    if (await editTitle.isVisible()) return 'title';
    return (await nameBox.isVisible()) ? 'form' : '';
  }, Boolean, h.WAIT.page);
  if (!where) throw h.failure(page, `The new data source's page shows no name to give it "${name}".`);
  if (where === 'title') await editTitle.click();
  await nameBox.fill(name);
  if (where === 'title') {
    await h.content(page).getByRole('button', { name: 'Save', exact: true }).click();
    const titled = await h.until(() => h.content(page).getByRole('heading', { name, exact: true }).isVisible(), Boolean, h.WAIT.dialog);
    if (!titled) throw h.failure(page, `The new data source's title did not take the name "${name}".`);
  }
  await saveAndTest(page).click();
  const said = await testResult(page);
  if (!/Data source is working/i.test(said || '')) throw h.failure(page, `The data source "${name}" was added, but the app's test says ${said ? `"${said}"` : 'nothing'}.`);
});

/**
 * Check that the app's own test of a data source says it works: its page's "Save & test", then the app's words.
 *
 * Example #1: Then the data source "Webship test data" should be working
 * Example #2: And the data source "TestData" should be working
 * Example #3: Then the data source "Webship test numbers" should be working
 * Example #4: And the data source "Webship test data" should be working
 * Example #5: Then the data source "TestData" should be working
 */
Then(/^the data source "([^"]*)" should be working$/, async function (name) {
  const page = this.page;
  await openDataSource(this, name);
  await saveAndTest(page).click();
  const said = await testResult(page);
  if (!/Data source is working/i.test(said || '')) throw h.failure(page, `Expected the data source "${name}" to be working, but the app's test says ${said ? `"${said}"` : 'nothing'}.`);
});

/**
 * Delete a data source from its page, the way a person does: "Delete", then the app's question; wait for it to be gone.
 *
 * Example #1: When I delete the data source "Webship test data"
 * Example #2: When we delete the data source "Webship test numbers"
 * Example #3: And I delete the data source "Webship test data"
 * Example #4: Then I delete the data source "Webship test data"
 * Example #5: When I delete the data source "Webship test sample"
 */
When(/^(?:I |we )?delete the data source "([^"]*)"$/, async function (name) {
  const page = this.page;
  await openDataSource(this, name);
  await h.content(page).getByRole('button', { name: 'Delete', exact: true }).last().click();
  const dialog = page.getByRole('dialog').first();
  if (!(await h.until(() => dialog.isVisible(), Boolean, h.WAIT.dialog))) throw h.failure(page, `The app asked nothing before deleting the data source "${name}".`);
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  const gone = await h.until(async () => (await h.api(this, 'GET', `/api/datasources/name/${encodeURIComponent(name)}`)).status === 404, Boolean, h.WAIT.page);
  if (!gone) throw h.failure(page, `The data source "${name}" is still there after its delete.`);
});
