@acceptance @multitenant
Feature: Tenant data isolation

  Background:
    Given I am logged in with the configured credentials

  @multitenant
  Scenario: Resources are isolated when changing tenants
    When I open the Issuance Profiles page
    And I start creating an Issuance Profile
    And I choose the Blank Template
    And I enter the Issuance Profile name "Cucumber Multitenant Profile"
    And I submit the Issuance Profile
    Then the Issuance Profile should be created

    When I open the Certification Authorities page
    And I start creating a Certification Authority
    And I configure a root Certification Authority
    And I submit the Certification Authority
    Then the Certification Authority should be created

    When I open the Create KeyPair and Certificate page
    And I select the first available Certification Authority
    And I configure the issued certificate
    And I submit the issued certificate
    Then the issued certificate should be created

    When I switch to tenant "TENANT-PRUEBA2"
    Then the multitenant resources should not be listed
    And the certificate from the other tenant should be inaccessible

  @multitenant
  Scenario: Resources are isolated between users in the same tenant
    When I open the Issuance Profiles page
    And I start creating an Issuance Profile
    And I choose the Blank Template
    And I enter the Issuance Profile name "Cucumber User Isolation Profile"
    And I submit the Issuance Profile
    Then the Issuance Profile should be created

    When I open the Certification Authorities page
    And I start creating a Certification Authority
    And I configure a root Certification Authority
    And I submit the Certification Authority
    Then the Certification Authority should be created

    When I open the Create KeyPair and Certificate page
    And I select the first available Certification Authority
    And I configure the issued certificate
    And I submit the issued certificate
    Then the issued certificate should be created

    When the second configured user opens the dashboard
    And the second user switches to tenant "TENANT-PRUEBA"
    Then the second user cannot access the first user's resources
