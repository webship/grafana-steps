Feature: The HTTP API
  The app's HTTP API with the admin's basic authentication: its health, a dashboard by its uid, and an annotation made
  and deleted on it.

  Background:
    Given I am signed in to the observability platform's API as "admin"

  Scenario: The app is healthy and has the pack's dashboard
    Then the observability platform's database should be "ok"
    And the dashboard "webship-shop" should be titled "Webship shop"

  Scenario: An annotation is made on a dashboard, then deleted
    When I make the annotation "Webship test deploy" on the dashboard "webship-shop"
    Then the dashboard "webship-shop" should have the annotation "Webship test deploy"
    When I delete the annotation "Webship test deploy" on the dashboard "webship-shop"
    Then the dashboard "webship-shop" should not have the annotation "Webship test deploy"
