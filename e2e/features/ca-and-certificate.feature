@acceptance
Feature: Certification Authorities and Issued Certificates

  Background:
    Given I am logged in with the configured credentials

  @certificate-authority
  Scenario: Create a root Certification Authority
    When I open the Certification Authorities page
    And I start creating a Certification Authority
    And I configure a root Certification Authority
    And I submit the Certification Authority
    Then the Certification Authority should be created

  @issued-certificate
  Scenario: Create an issued certificate
    When I open the Create KeyPair and Certificate page
    And I select the first available Certification Authority
    And I configure the issued certificate
    And I submit the issued certificate
    Then the issued certificate should be created
