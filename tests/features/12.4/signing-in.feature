Feature: Signing in to the observability platform
  The admin signs in through the login page and out from the profile menu; a wrong password is refused with the
  page's own message. The app locks a login out after five wrong passwords in five minutes: one scenario types one.

  Scenario: The admin signs in through the form, then out
    When I sign in to the observability platform as "admin"
    Then I should be signed in to the observability platform
    When I sign out of the observability platform
    Then I should be signed out of the observability platform

  Scenario: A wrong password is refused
    When I sign in to the observability platform as "admin" with a wrong password
    Then the login of the observability platform should say "Invalid username or password"
    And I should be signed out of the observability platform

  Scenario: Signed in the fast way, with the session of the first sign-in
    Given I am signed in to the observability platform as "admin"
    Then I should be signed in to the observability platform
