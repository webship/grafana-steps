'use strict';

// Signing in and out of the observability platform. A scenario names an account by its handle in
// worldParameters.users (its password from the environment); the app keeps a session in a cookie (grafana_session).

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./grafana-support');

// The session cookies each account got on its first sign-in of the run, by the address of the app: a later scenario
// signs in with them at once. A sign-out ends the session they belong to, so it forgets them.
const SESSIONS = new Map();

/**
 * Sign in through the login page, the way a person does: its "Email or username" and "Password", then "Log in"; wait
 * for the app and its Profile button.
 *
 * Example #1: When I sign in to the observability platform as "admin"
 * Example #2: When we sign in to the observability platform as "admin"
 * Example #3: Given I sign in to the observability platform as "admin"
 * Example #4: And I sign in to the observability platform as "admin"
 * Example #5: When I sign in to the observability platform as "admin"
 */
When(/^(?:I |we )?sign in to the observability platform as "([^"]*)"$/, async function (handle) {
  const page = this.page;
  const who = h.account(this, handle);
  await page.goto(h.url(this, '/login'));
  const state = await h.signedState(page);
  if (state === 'in') return;
  if (state !== 'out') throw h.failure(page, 'Expected the login page, but the app shows neither it nor its Profile button.');
  await page.getByLabel('Email or username', { exact: true }).fill(who.username);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await h.logInButton(page).click();
  const after = await h.until(async () => {
    if (await h.profileButton(page).isVisible()) return 'in';
    const alert = page.getByRole('alert').first();
    if (await alert.isVisible()) return `refused: ${h.words(await alert.innerText())}`;
    return '';
  }, Boolean, h.WAIT.page);
  if (after !== 'in') throw h.failure(page, `The account "${handle}" was not signed in${after ? `: "${after.replace(/^refused: /, '')}"` : ''}.`);
});

/**
 * Sign in with a password the account does not have (made at random), through the login page; wait for the page's
 * message. The scenarios about a refused sign-in read it next. (The app locks an account out after five wrong
 * passwords in five minutes: a suite types one.)
 *
 * Example #1: When I sign in to the observability platform as "admin" with a wrong password
 * Example #2: When we sign in to the observability platform as "admin" with a wrong password
 * Example #3: And I sign in to the observability platform as "admin" with a wrong password
 * Example #4: Given I sign in to the observability platform as "admin" with a wrong password
 * Example #5: When I sign in to the observability platform as "admin" with a wrong password
 */
When(/^(?:I |we )?sign in to the observability platform as "([^"]*)" with a wrong password$/, async function (handle) {
  const page = this.page;
  const who = h.account(this, handle);
  await page.goto(h.url(this, '/login'));
  if ((await h.signedState(page)) !== 'out') throw h.failure(page, 'Expected the login page, but the app shows its Profile button: sign out first.');
  await page.getByLabel('Email or username', { exact: true }).fill(who.username);
  await page.getByLabel('Password', { exact: true }).fill(`not-${require('crypto').randomBytes(6).toString('hex')}`);
  await h.logInButton(page).click();
  if (!(await h.until(() => page.getByRole('alert').first().isVisible(), Boolean, h.WAIT.page))) {
    throw h.failure(page, `Expected the login page to refuse "${handle}" with a wrong password, but it showed no message.`);
  }
});

/**
 * Be signed in, the fast way: with the session the account got on its first sign-in of the run; else through the
 * app's own login (POST /login, as its login page sends it). The scenarios about signing in use the form step.
 *
 * Example #1: Given I am signed in to the observability platform as "admin"
 * Example #2: Given we are signed in to the observability platform as "admin"
 * Example #3: And I am signed in to the observability platform as "admin"
 * Example #4: Given I am signed in to the observability platform as "admin"
 * Example #5: And we are signed in to the observability platform as "admin"
 */
Given(/^(?:I am |we are )signed in to the observability platform as "([^"]*)"$/, async function (handle) {
  const page = this.page;
  const key = `${h.base(this)}|${handle}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!SESSIONS.has(key)) {
      const who = h.account(this, handle);
      const res = await page.request.post(h.url(this, '/login'), { data: { user: who.username, password: who.password }, failOnStatusCode: false });
      if (!res.ok()) throw h.failure(page, `The account "${handle}" was not signed in: the app answered ${res.status()}.`);
      SESSIONS.set(key, (await page.context().cookies(h.base(this))).filter((c) => /^grafana_session/.test(c.name)));
    }
    await page.context().addCookies(SESSIONS.get(key));
    await page.goto(h.url(this, '/'));
    if ((await h.signedState(page)) === 'in') return;
    SESSIONS.delete(key);
  }
  throw h.failure(page, `The account "${handle}" was not signed in: the app showed its login page.`);
});

/**
 * Sign out from the profile menu, the way a person does: the "Profile" button, then "Sign out"; wait for the login
 * page.
 *
 * Example #1: When I sign out of the observability platform
 * Example #2: When we sign out of the observability platform
 * Example #3: And I sign out of the observability platform
 * Example #4: Then I sign out of the observability platform
 * Example #5: When I sign out of the observability platform
 */
When(/^(?:I |we )?sign out of the observability platform$/, async function () {
  const page = this.page;
  if ((await h.signedState(page)) !== 'in') {
    await page.goto(h.url(this, '/'));
    if ((await h.signedState(page)) !== 'in') throw h.failure(page, 'Expected to be signed in to sign out, but the app shows its login page.');
  }
  await h.profileButton(page).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  if ((await h.signedState(page)) !== 'out') throw h.failure(page, 'Expected the login page after the sign-out, but the app still shows its Profile button.');
  for (const key of [...SESSIONS.keys()]) if (key.startsWith(`${h.base(this)}|`)) SESSIONS.delete(key);
});

/**
 * Check that the app shows its pages to a signed-in account (its Profile button), or its login page.
 *
 * Example #1: Then I should be signed in to the observability platform
 * Example #2: Then I should be signed out of the observability platform
 * Example #3: And we should be signed in to the observability platform
 * Example #4: And we should be signed out of the observability platform
 * Example #5: Then I should be signed in to the observability platform
 */
Then(/^(?:I|we) should be signed (in to|out of) the observability platform$/, async function (which) {
  const want = which === 'in to' ? 'in' : 'out';
  const state = await h.signedState(this.page);
  if (state !== want) {
    throw h.failure(this.page, want === 'in'
      ? 'Expected to be signed in, but the app shows its login page.'
      : 'Expected to be signed out, but the app shows its Profile button.');
  }
});

/**
 * Check the message the login page shows, by its words (after a refused sign-in: "Invalid username or password").
 *
 * Example #1: Then the login of the observability platform should say "Invalid username or password"
 * Example #2: And the login of the observability platform should say "Login failed"
 * Example #3: Then the login of the observability platform should say "Invalid username"
 * Example #4: And the login of the observability platform should say "Invalid username or password"
 * Example #5: Then the login of the observability platform should say "Login failed"
 */
Then(/^the login of the observability platform should say "([^"]*)"$/, async function (text) {
  const page = this.page;
  const said = await h.until(async () => h.words(await page.getByRole('alert').first().innerText({ timeout: 1000 })), (t) => (t || '').includes(text), h.WAIT.dialog);
  if (!(said || '').includes(text)) throw h.failure(page, `Expected the login of the observability platform to say "${text}", but it says ${said ? `"${said}"` : 'nothing'}.`);
});
