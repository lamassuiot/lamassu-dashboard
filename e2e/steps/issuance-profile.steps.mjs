import { Then, When } from '@cucumber/cucumber';

When('I open the Issuance Profiles page', async function () {
  await this.page.goto(`${this.baseUrl}/signing-profiles`, { waitUntil: 'domcontentloaded' });
  await this.page.getByRole('heading', { name: 'Issuance Profiles', exact: true }).waitFor({ state: 'visible' });
});

When('I start creating an Issuance Profile', async function () {
  await this.page.getByRole('button', { name: /Create New Profile/i }).first().click();
  await this.page.getByRole('heading', { name: 'Create Issuance Profile' }).waitFor({ state: 'visible' });
});

When('I choose the Blank Template', async function () {
  await this.page.getByRole('button', { name: /Blank Template/i }).click();
  await this.page.getByRole('heading', { name: 'Profile Configuration' }).waitFor({ state: 'visible' });
});

When('I enter the Issuance Profile name {string}', async function (profileName) {
  this.profileName = `${profileName} ${Date.now()}`;
  await this.page.getByLabel('Profile Name').fill(this.profileName);
});

When('I submit the Issuance Profile', async function () {
  await this.page.getByRole('button', { name: 'Create Profile' }).click();
});

Then('the Issuance Profile should be created', async function () {
  await this.page.waitForURL(/\/signing-profiles\/?$/, { timeout: 60_000 });
  await this.page.getByRole('heading', { name: 'Issuance Profiles', exact: true }).waitFor({ state: 'visible' });
  await this.page.getByText(this.profileName, { exact: true }).waitFor({ state: 'visible' });
});
