# grafana-steps

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/grafana-steps) · [GitHub](https://github.com/webship/grafana-steps) · [Issues](https://github.com/webship/grafana-steps/issues) · [Releases](https://github.com/webship/grafana-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/grafana-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

<p align="center"><img src="https://raw.githubusercontent.com/webship/grafana-steps/2.0.x/assets/logo.svg" alt="Grafana logo" width="96"></p>

Cucumber step definitions for Grafana, the open-source observability platform, for
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js.

Grafana draws its pages in the browser from its HTTP API: a dashboard's panels are regions named by their titles and
filled once their queries ran, its time range and its variables are in the address, a query runs in Explore, and an
alert rule takes its state at its evaluations. The steps work on them as a person sees them, by the names a person
reads, and wait on what the app itself shows, never for a fixed time. No step phrase names the app: they say "the
observability platform".

## Requirements

- Node.js 24 or newer.
- webship-js 2.0.20 or newer.
- Grafana 13.3 or 12.4 (the two lines this pack is proven on), and an account with the Admin role of its organisation
  (the steps add data sources, dashboards and alert rules).
- The TestData data source, the default one, for the steps of Explore and for the example dashboards (Grafana ships
  it; the test sites add it through the API).

## Install

```bash
npm install --save-dev webship-js @webship-js/grafana-steps
```

List its step definitions in `cucumber.js`, after webship-js's own, and name the account in its world parameters, its
password from the environment:

```js
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/grafana-steps/tests/step-definitions/**/*.js',
  'tests/step-definitions/**/*.js',
],
worldParameters: {
  launchUrl: 'http://127.0.0.1:3000',
  users: {
    admin: { username: process.env.GRAFANA_ADMIN_USER || 'admin', password: process.env.GRAFANA_ADMIN_PASSWORD },
  },
},
```

Grafana 13.3's pages make requests that the app expects to fail, and the browser logs each as an error: see
[JavaScript](#javascript) for the addresses this pack's own suite leaves out.

With the [Webship Workspace](https://github.com/webship/workspace) and its Grafana plugin
(`@webship.co/workspace-grafana`), a Grafana is a command away, its admin made and this pack in its testing setup.

## Quick start

```gherkin
Feature: The shop's dashboard
  Scenario: The orders of a region
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the panel "Orders today" should show "42"
    And the table "Orders by region" should have the row "north 12"
    When I set the time range to "Last 24 hours"
    And I set the variable "region" to "north"
    Then the time range should be "Last 24 hours"
    And the panel "Selected region" should show "north"
```

```gherkin
Feature: An alert
  Scenario: An alert rule over its threshold fires
    Given I am signed in to the observability platform as "admin"
    When I make the alert rule "Webship test orders" from this JSON:
      """
      {
        "condition": "C",
        "data": [
          { "refId": "A", "relativeTimeRange": { "from": 600, "to": 0 }, "datasourceUid": "testdata",
            "model": { "refId": "A", "scenarioId": "csv_metric_values", "stringInput": "42,42,42" } },
          { "refId": "B", "datasourceUid": "__expr__",
            "model": { "refId": "B", "type": "reduce", "expression": "A", "reducer": "last" } },
          { "refId": "C", "datasourceUid": "__expr__",
            "model": { "refId": "C", "type": "threshold", "expression": "B", "conditions": [ { "evaluator": { "type": "gt", "params": [40] } } ] } }
        ]
      }
      """
    Then the alert rule "Webship test orders" should be firing
    When I delete the alert rule "Webship test orders"
    Then the alert rules should not list "Webship test orders"
```

```gherkin
Feature: The API
  Scenario: An annotation on a dashboard
    Given I am signed in to the observability platform's API as "admin"
    When I make the annotation "Webship test deploy" on the dashboard "webship-shop"
    Then the dashboard "webship-shop" should have the annotation "Webship test deploy"
```

## How the steps find things and wait

- **Names.**
  - A dashboard is named by its title, a panel by its title, a table's row by its cells in order ("north 12"), a time
    range by the words of its quick range ("Last 24 hours"), a variable by its name and a value by its words.
  - A data source by its name, and its type by the words of its card ("TestData"); an alert rule by its title; the
    account by its handle in `worldParameters.users`.
  - The steps of the API name a dashboard by its uid ("webship-shop").
- **Panels.** A panel is a region named by its title; the steps wait for its words (a stat's value, a text panel's
  words, a table's rows) once its query ran.
- **The address.** The time range and the variables are in the address of a dashboard (`from=`, `to=`,
  `var-<name>=`): a step that sets one waits for the toolbar or the address to say it.
- **An alert rule's state** is computed by the app at the rule's evaluations: the steps ask the app's own API
  (`/api/prometheus/grafana/api/v1/rules`) until it says the state, then read the rule in the list. The rules the steps
  make are evaluated every 10 seconds, in a folder ("Webship test alerts") and a group of their own.
- **Made from JSON.** A dashboard or an alert rule a scenario needs is made through the app's HTTP API from the JSON the
  scenario gives, as a provisioning file makes one; a dashboard keeps the uid of its JSON.
- **Questions.** A delete asks first, in a dialog ("Delete"); for a dashboard it asks for the word "Delete" to be
  typed. The steps answer it and wait for what was deleted to be gone.
- **Signing in.** The login page is filled by its fields' labels. A sign-in the fast way gives the browser the session
  of the account's first sign-in of the run; a sign-out ends that session.

Every failure says what was expected, what was found, the page, and a hint.

## The two lines

| | 13.3 | 12.4 |
| --- | --- | --- |
| A data source type among the types | a button "TestData" | a button "Add new data source TestData" |
| A new data source's name | in the page's title ("Edit title", its own Save) | a "Name" field of the form |
| The time picker | a dialog "Time range picker" | an overlay |
| Explore's TestData scenario select | "Test Data Query scenario select" | "Scenario" |
| The Delete dialog of the dashboards' list | "Deleted dashboards will be kept in the history for up to 12 months …" | "This action will delete the following content: …" |
| A deleted dashboard | listed in Dashboards, Recently deleted (Restore only) | kept, without a page |
| The alert rules' list | the List view by default, each rule in it | the Grouped view by default; in the List view, a closed section per folder, which the steps open |
| Its own failed requests in the browser | user storage 404, quotas 501, the plugin catalogue 404 | none |

The steps take both.

## JavaScript

Grafana is drawn by JavaScript: the steps of its pages need it. The steps of the API need no page of the app.

The suite runs in a browser with JavaScript and fails a scenario on any error the page raises or logs, except the
answers the browser logs for requests the app makes and expects to fail. `cucumber.js` leaves these out by their
address (`javascript.ignore`), and nothing else:

| Address | Answer | When |
| --- | --- | --- |
| `apis/userstorage.grafana.app/…/user-storage/…` | 404 | 13.3 asks its user storage for what it keeps for a user (the page history, the alert rules' view, a notice it showed) before there is any |
| `apis/quotas.grafana.app/…/usage?…` | 501 | 13.3's dashboards' search asks for the folders' and dashboards' quota usage, which a server without quotas does not serve |
| `api/gnet/plugins/…/versions/…` | 404 | a data source's page asks the plugin catalogue about its plugin's version, which it does not list for a plugin built into the app |
| `…/login` | 401 | a refused sign-in; with or without its status text ("401 (Unauthorized)", or "401 ()" over HTTP/2, which has none) |

## Steps

### `grafana-auth.steps.js` (6)

| Step | What it does |
| --- | --- |
| `When I sign in to the observability platform as "…"` | The login page: its "Email or username" and "Password", Log in; waits for the app and its Profile button |
| `When I sign in to the observability platform as "…" with a wrong password` | The same with a password made at random; waits for the page's message |
| `Given I am signed in to the observability platform as "…"` | With the session of the account's first sign-in of the run, else the app's own login |
| `When I sign out of the observability platform` | The Profile menu's Sign out; waits for the login page |
| `Then I should be signed in to\|out of the observability platform` | The Profile button, or the login page |
| `Then the login of the observability platform should say "…"` | The message of the login page ("Login failed", "Invalid username or password") |

### `grafana-data-sources.steps.js` (3)

| Step | What it does |
| --- | --- |
| `When I add the "…" data source named "…"` | Connections, Add new data source, the type by its words, its name, Save & test; waits for "Data source is working" |
| `Then the data source "…" should be working` | Its page's Save & test, and the app's answer |
| `When I delete the data source "…"` | Its page's Delete and the question; waits for it to be gone |

### `grafana-dashboards.steps.js` (9)

| Step | What it does |
| --- | --- |
| `When I open the observability platform's dashboard "…"` | Dashboards, searched for its title, its link; waits for its page |
| `Then the panel "…" should show "…"` | A panel by its title, its words once its query ran |
| `Then the table "…" should have the row "…"` | A table panel's row, by its cells in order |
| `When I set the time range to "…"` | The time picker, a quick range by its words; waits for the toolbar to say it |
| `Then the time range should be "…"` | What the toolbar says ("Last 6 hours") |
| `When I set the variable "…" to "…"` | The variable's picker and its value; waits for the address to carry it |
| `When I mark\|unmark the dashboard as a favourite` | The button beside the dashboard's title; waits for it to say so |
| `Then the dashboard should [not] be a favourite` | The same button |
| `When I delete the observability platform's dashboard "…"` | Its row's checkbox in the list, Delete, the word "Delete" typed; waits for it to be gone |

### `grafana-explore.steps.js` (2)

| Step | What it does |
| --- | --- |
| `When I run the "…" query with "…" in Explore` | TestData's scenario by its words, its "String Input", Run query; waits for the result table |
| `Then the query's table should show "…"` | A cell of the result table |

### `grafana-alerting.steps.js` (2)

| Step | What it does |
| --- | --- |
| `Then the alert rule "…" should be firing\|normal\|pending` | The state the app's API says, waited for, then the rule in the list |
| `When I delete the alert rule "…"` | Through the API; then the deleted rule the app keeps and the rule's state history, deleted for good |

### `grafana-content.steps.js` (2)

| Step | What it does |
| --- | --- |
| `When I make the dashboard\|alert rule "…" from this JSON:` | Through the API: a dashboard under the uid of its JSON; an alert rule in the steps' own folder and group |
| `Then the data sources\|dashboards\|alert rules should [not] list "…"` | The list's page, by the name |

### `grafana-api.steps.js` (5)

| Step | What it does |
| --- | --- |
| `Given I am signed in to the observability platform's API as "…"` | Basic authentication for the API steps of the scenario; the app answers who it is (`/api/user`) |
| `Then the observability platform's database should be "…"` | What `/api/health` says of the database ("ok") |
| `When I make\|delete the annotation "…" on the dashboard "…"` | `POST /api/annotations` at this moment, or the dashboard's annotations of that text deleted |
| `Then the dashboard "…" should [not] have the annotation "…"` | `GET /api/annotations?dashboardUID=…` |
| `Then the dashboard "…" should be titled "…"` | `GET /api/dashboards/uid/…` |

## Users and roles

The accounts this suite signs in as, each with a real role of Grafana (the build makes them with its own tools).

| User | Role in Grafana | What they can do |
| --- | --- | --- |
| `admin` | Server Admin + org Admin | Users, orgs, data sources, everything |

More roles: planned (`editor`, `viewer`).

Roles as Grafana documents them: https://grafana.com/docs/grafana/latest/administration/roles-and-permissions/

## The test account

The scenarios name the account by a handle, from `worldParameters.users` in `cucumber.js`. Its password comes from the
environment, never from a file: `GRAFANA_ADMIN_PASSWORD`, and `GRAFANA_ADMIN_USER` (default `admin`). The test sites'
admin gets it on its command's input (`grafana cli admin reset-admin-password --password-from-stdin`); no scenario
makes or removes an account.

The app locks a login out for five minutes after five wrong passwords in five minutes: the suite types one wrong
password, and the assertions that must fail one more.

## What a run leaves behind

What a scenario makes is test content, named "Webship test …" (a data source, a dashboard, alert rules, an annotation),
and removed before the scenario ends; the favourite a scenario marks is unmarked. So the suite runs twice on the same
site. Two things the app keeps after a delete are handled apart:

- **Deleted alert rules.** Both lines keep a deleted alert rule, one entry per delete, so they would pile up run after
  run. The step that deletes a rule deletes that entry for good too (`DELETE
  /api/ruler/grafana/api/v1/trash/rule/guid/<guid>`), and the state history the app wrote for the rule (an annotation
  at each change of its state).
- **Deleted dashboards stay, one per uid.** The app keeps a deleted dashboard in its history of deleted dashboards for
  up to 12 months (13.3 lists it in Dashboards, Recently deleted, whose only action is Restore; 12.4 keeps it without a
  page). Neither line deletes one for good, in its pages or through its API: a delete of the entry, by the dashboard
  API or its storage API, answers 404 and the entry stays until its retention ends. But the history keeps one entry
  per uid, replaced at each delete: the dashboard a scenario makes and deletes has a fixed uid (`webship-test-copy`),
  so however many times the suite runs, one entry stays. The test site's first run says how many there are.

## Phrases shared with other packs

None. Before its release the pack was checked against the 67 published packs. A first listing found two phrases it
shared with the Jira pack ("I open the dashboard …", "I delete the dashboard …"); they now carry the app's own noun
("I open the observability platform's dashboard …", "I delete the observability platform's dashboard …"), and the
listing again found none of its phrases in any other pack.

## Findings

Grafana is used as it ships. Read while the steps were written, left as they are and not filed:

1. **There is no permanent delete of a deleted dashboard** on either line, in the pages or through the API (see
   above); only alert rules have one.
2. **Deleted alert rules are kept, one per delete,** on both lines, until they are deleted for good through the
   ruler's trash address.
3. **An alert rule's state history is kept after the rule's delete:** the annotations the app wrote at its state's
   changes (organisation-wide, tagged `alertname:<title>`) stay; the step that deletes a rule deletes them.
4. **Grafana 13.3's pages log failed requests as errors** for services a server without them does not serve: the user
   storage (404), the quotas' usage (501), the plugin catalogue's version of a built-in plugin (404). 12.4 logs none of
   them.
5. **Grafana 13.3 names a new data source in the page's title** ("Edit title", then its own Save); 12.4 in a "Name"
   field of the form.
6. **A refused sign-in answers 401,** which the browser logs as an error; the app locks a login out after five wrong
   passwords in five minutes.
7. **At its first start, Grafana downloads its preinstalled plugins** from its catalogue into its data folder (13.3.2:
   eight, 248 MB; 12.4.16: four, 48 MB), and takes the latest minor version of each again at every start. The test
   sites turn that off (see [Testing this package](#testing-this-package)).
8. **Grafana 13.3 needs more than 12.4:** here it held 300 to 770 MiB of memory once started (12.4: 120 to 270 MiB),
   and its first start runs more database migrations. Both stop within a fifth of a second on a stop signal.
9. **The dashboards' list is drawn again once the requests of its search come back,** and a row drawn again forgets a
   click made on its checkbox before that: the step that deletes a dashboard ticks its row once the list's search has
   answered, the page's requests are done and the row stays the same element, then reads the box; when it is not
   ticked, it waits all of that again, three tries at most (webship/grafana-steps#3, seen on apps slower than the test
   sites).
10. **Over HTTP/2 the browser logs a refused sign-in as "401 ()",** with no status text: the address of the login is
   what this pack's suite leaves out, with any status text.

## Grafana's own tests and this pack

Grafana has a Playwright suite of its own (`e2e-playwright`, AGPL-3.0): its login, dashboards, panels, the time picker,
variables, Explore and alerting. It was read for their flows; nothing of it is in this repository, and the fixtures
are this pack's own.

## Testing this package

Two sites, each Grafana's official image (pinned by its digest), made at the run by `.github/scripts/build-site.sh`:
analytics, the update checks and the news feed off, its preinstalled plugins off, its admin's password given on the
command's input, then, through its HTTP API, `.github/scripts/first-run.js` makes the TestData data source (the
default) and this pack's fixtures, and removes what a run left behind ("Webship test …" data sources, dashboards,
folders, alert rules and their deleted entries, annotations).

The preinstalled plugins off (`GF_PLUGINS_PREINSTALL_DISABLED=true`): at its first start, Grafana downloads plugins
from its catalogue into its data folder, and takes the latest minor version of each again at every start (13.3.2:
eight, 248 MB, the drilldown apps for logs, metrics, traces and profiles, the advisor, and newer versions of the
CloudWatch, Prometheus and Tempo data sources; 12.4.16: the four drilldown apps, 48 MB). Off, nothing is downloaded and
the sites run what the image holds, the same at every run: what it leaves out is the drilldown apps and the advisor,
which no step uses; every data source type the image bundles stays (Prometheus, Loki, Tempo, Jaeger, CloudWatch,
Elasticsearch, MySQL, PostgreSQL, TestData and the others).

| Site | What it is |
| --- | --- |
| `13.3` (default), `http://127.0.0.1:8570` | Grafana 13.3.2, the latest |
| `12.4`, `http://127.0.0.1:8571` | Grafana 12.4.16, the last of 12.x |

The fixture is the dashboard "Webship shop" (`tests/fixtures/dashboards/webship-shop.json`, uid `webship-shop`):
the stat "Orders today" (42), the table "Orders by region" (north 12, south 30, east 7), the variable "region" (north,
south, east; south by default) and the text panel "Selected region", which shows it. Its values come from TestData's
CSV content, so they are the same at every run.

```bash
npm ci
npx playwright install chromium
export GRAFANA_ADMIN_PASSWORD=…                       # the sites' admin, from the environment
bash .github/scripts/build-site.sh 13.3               # and 12.4
npx cucumber-js                                       # the 13.3 site's suite
SITE=12.4 npx cucumber-js                             # the 12.4 site's
npm run test:must-fail                                # the assertions that must fail (SITE=12.4 for the other site)
npm run test:examples                                 # every example and feature step resolves to one definition
npm run test:paths                                    # a feature named on the command line runs alone
bash .github/scripts/remove-site.sh 13.3              # the site's container and its volume
```

CI does the same for each site, with a password made for the run: the suite twice, then the assertions that must fail,
each failing at its last step with the message it announces and a hint.

## How the steps were written

Every page a step touches was opened in a real browser first and read while it changed, on 13.3.2, and compared on
12.4.16 by script: how a panel is named, what a table's rows say, how the time picker and a variable's picker open,
what the delete asks, where a deleted dashboard and a deleted alert rule go. The steps were written from that, and are
proven on Grafana 13.3.2 and 12.4.16, in English, with Chromium.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT

## Logo

The logo is Simple Icons' Grafana icon (`icons/grafana.svg` of simple-icons 16.37.0, CC0-1.0), in the colour the set
lists for the brand (`#F46800`); its path is unmodified. It names the app the pack tests. Grafana and its mark are
Grafana Labs'. It is not covered by this package's licence.
