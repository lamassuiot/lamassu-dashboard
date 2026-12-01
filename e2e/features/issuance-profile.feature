@acceptance
Feature: Issuance Profiles

  Background:
    Given I am logged in with the configured credentials

  @issuance-profile
  Scenario: Create an Issuance Profile from the blank template
    When I open the Issuance Profiles page
    And I start creating an Issuance Profile
    And I choose the Blank Template
    And I enter the Issuance Profile name "Cucumber E2E Profile"
    And I submit the Issuance Profile
    Then the Issuance Profile should be created
