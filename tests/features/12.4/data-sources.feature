Feature: Data sources
  A data source is added through the app's pages, tested by the app itself and deleted; the list follows. The site's
  first run makes the TestData data source the dashboards read.

  Background:
    Given I am signed in to the observability platform as "admin"

  Scenario: The data source the dashboards read is working
    Then the data sources should list "TestData"
    And the data source "TestData" should be working

  Scenario: A data source is added, tested and deleted
    When I add the "TestData" data source named "Webship test data"
    Then the data sources should list "Webship test data"
    And the data source "Webship test data" should be working
    When I delete the data source "Webship test data"
    Then the data sources should not list "Webship test data"
