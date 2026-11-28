Feature: Dashboards
  The pack's own dashboard ("Webship shop", made from tests/fixtures by the site's first run) is opened by its title
  and read by its panels; its time range and its variable are set; it is marked as a favourite and unmarked. A
  dashboard a scenario makes from JSON, under a uid of its own, is found, opened and deleted from the list: the app
  keeps one entry for it in its history of deleted dashboards, replaced at each run.

  Background:
    Given I am signed in to the observability platform as "admin"

  Scenario: The panels of a dashboard show their values
    When I open the observability platform's dashboard "Webship shop"
    Then the panel "Orders today" should show "42"
    And the table "Orders by region" should have the row "north 12"
    And the table "Orders by region" should have the row "south 30"
    And the panel "Selected region" should show "south"

  Scenario: The time range and a variable of a dashboard are set
    When I open the observability platform's dashboard "Webship shop"
    Then the time range should be "Last 6 hours"
    When I set the time range to "Last 24 hours"
    Then the time range should be "Last 24 hours"
    When I set the variable "region" to "north"
    Then the panel "Selected region" should show "north"

  Scenario: A dashboard is marked as a favourite, then unmarked
    When I open the observability platform's dashboard "Webship shop"
    And I mark the dashboard as a favourite
    Then the dashboard should be a favourite
    When I unmark the dashboard as a favourite
    Then the dashboard should not be a favourite

  Scenario: A dashboard made from JSON is found, opened, then deleted from the list
    When I make the dashboard "Webship test copy" from this JSON:
      """
      {
        "uid": "webship-test-copy",
        "panels": [
          { "id": 1, "type": "stat", "title": "Orders total", "gridPos": { "x": 0, "y": 0, "w": 8, "h": 6 },
            "datasource": { "type": "grafana-testdata-datasource", "uid": "testdata" },
            "targets": [ { "refId": "A", "scenarioId": "csv_content", "csvContent": "orders\n49" } ] }
        ]
      }
      """
    Then the dashboards should list "Webship test copy"
    When I open the observability platform's dashboard "Webship test copy"
    Then the panel "Orders total" should show "49"
    When I delete the observability platform's dashboard "Webship test copy"
    Then the dashboards should not list "Webship test copy"
