Feature: Alert rules
  An alert rule made from JSON, in a folder and a group of the steps' own evaluated every 10 seconds, takes its state
  from the values TestData gives: over its threshold it fires, under it it stays normal. Deleted, a rule leaves
  nothing behind: the deleted rule the app keeps is deleted for good.

  Background:
    Given I am signed in to the observability platform as "admin"

  Scenario: An alert rule over its threshold fires, then is deleted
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
    And the alert rules should list "Webship test orders"
    When I delete the alert rule "Webship test orders"
    Then the alert rules should not list "Webship test orders"

  Scenario: An alert rule under its threshold stays normal, then is deleted
    When I make the alert rule "Webship test stock" from this JSON:
      """
      {
        "condition": "C",
        "data": [
          { "refId": "A", "relativeTimeRange": { "from": 600, "to": 0 }, "datasourceUid": "testdata",
            "model": { "refId": "A", "scenarioId": "csv_metric_values", "stringInput": "3,2,1" } },
          { "refId": "B", "datasourceUid": "__expr__",
            "model": { "refId": "B", "type": "reduce", "expression": "A", "reducer": "last" } },
          { "refId": "C", "datasourceUid": "__expr__",
            "model": { "refId": "C", "type": "threshold", "expression": "B", "conditions": [ { "evaluator": { "type": "gt", "params": [40] } } ] } }
        ]
      }
      """
    Then the alert rule "Webship test stock" should be normal
    When I delete the alert rule "Webship test stock"
    Then the alert rules should not list "Webship test stock"
