# Each scenario fails at its last step by design. They change nothing on the site: they sign in, open pages and read
# (the wrong password one types one wrong password, of the five the app allows a login in five minutes).
@must-fail
Feature: The site, asserted wrong
  Each scenario asserts something about the site that is not true, at its last step.

  Scenario: An account the run does not have
    Fails with: No account "nobody" in worldParameters.users.
    Given I am signed in to the observability platform as "nobody"

  Scenario: Signed in, asserted signed out
    Fails with: Expected to be signed out, but the app shows its Profile button.
    Given I am signed in to the observability platform as "admin"
    Then I should be signed out of the observability platform

  Scenario: A message the login page does not show
    Fails with: Expected the login of the observability platform to say "Welcome back", but it says "Login failed Invalid username or password".
    When I sign in to the observability platform as "admin" with a wrong password
    Then the login of the observability platform should say "Welcome back"

  Scenario: A dashboard the app does not have
    Fails with: No dashboard titled "Webship nothing" in the dashboards' search.
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship nothing"

  Scenario: A panel that shows another value
    Fails with: Expected the panel "Orders today" to show "41", but it shows "Orders today 42".
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the panel "Orders today" should show "41"

  Scenario: A panel the dashboard does not have
    Fails with: No panel titled "Refunds" on the open dashboard.
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the panel "Refunds" should show "0"

  Scenario: A row the table does not have
    Fails with: Expected the table "Orders by region" to have the row "west 5", but its rows are "region orders", "north 12", "south 30", "east 7".
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the table "Orders by region" should have the row "west 5"

  Scenario: A time range the toolbar does not say
    Fails with: Expected the time range to be "Last 24 hours", but the toolbar says "Last 6 hours".
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the time range should be "Last 24 hours"

  Scenario: A quick range the time picker does not offer
    Fails with: The time picker offers no quick range "Last 9 years".
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    And I set the time range to "Last 9 years"

  Scenario: A value the variable does not offer
    Fails with: The variable "region" offers no value "west".
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    And I set the variable "region" to "west"

  Scenario: A dashboard that is not a favourite, asserted one
    Fails with: Expected "Webship shop" to be a favourite, but it is not.
    Given I am signed in to the observability platform as "admin"
    When I open the observability platform's dashboard "Webship shop"
    Then the dashboard should be a favourite

  Scenario: A dashboard the list does not show
    Fails with: Expected the dashboards to list "Webship nothing", but the list does not show it.
    Given I am signed in to the observability platform as "admin"
    Then the dashboards should list "Webship nothing"

  Scenario: A data source the app does not have
    Fails with: No data source is named "Webship nothing".
    Given I am signed in to the observability platform as "admin"
    Then the data source "Webship nothing" should be working

  Scenario: A value the query's table does not show
    Fails with: Expected the query's table to show "99", but its rows are
    Given I am signed in to the observability platform as "admin"
    When I run the "CSV Metric Values" query with "7,8,42" in Explore
    Then the query's table should show "99"

  Scenario: An alert rule the app does not have
    Fails with: No alert rule titled "Webship nothing".
    Given I am signed in to the observability platform as "admin"
    Then the alert rule "Webship nothing" should be firing

  Scenario: A database the health check does not report
    Fails with: Expected the app's health to say its database is "down", but it says "ok".
    Given I am signed in to the observability platform's API as "admin"
    Then the observability platform's database should be "down"

  Scenario: A dashboard titled otherwise
    Fails with: Expected the dashboard "webship-shop" to be titled "Webship store", but it is titled "Webship shop".
    Given I am signed in to the observability platform's API as "admin"
    Then the dashboard "webship-shop" should be titled "Webship store"

  Scenario: An annotation the dashboard does not have
    Fails with: Expected the dashboard "webship-shop" to have the annotation "Webship nothing", but it has none of that text.
    Given I am signed in to the observability platform's API as "admin"
    Then the dashboard "webship-shop" should have the annotation "Webship nothing"
