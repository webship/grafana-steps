Feature: Explore
  A query of TestData, the default data source, is run in Explore and its result table read.

  Scenario: The values of a query are in its result table
    Given I am signed in to the observability platform as "admin"
    When I run the "CSV Metric Values" query with "7,8,42" in Explore
    Then the query's table should show "42"
    And the query's table should show "7"
