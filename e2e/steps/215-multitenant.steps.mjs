import { Then, When } from "@cucumber/cucumber";

When("I switch to tenant {string}", async function (tenantId) {
    const userButton = this.page.getByRole("button", { name: /\/ TENANT-/ });
    await userButton.click();

    const tenantSelector = this.page.getByRole("combobox", { name: "Select tenant" });
    await tenantSelector.click();
    await this.page.getByRole("option", { name: tenantId, exact: true }).click();

    await this.page.getByRole("button", { name: new RegExp(tenantId) }).waitFor({ state: "visible" });
});

async function assertResourceIsNotListed(page, baseUrl, path, heading, resourceName) {
    await page.goto(`${baseUrl}${path}`, { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: heading, exact: true }).waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");

    if ((await page.getByText(resourceName, { exact: true }).count()) !== 0) {
        throw new Error(`Resource "${resourceName}" is visible for the selected tenant.`);
    }
}

Then("the multitenant resources should not be listed", { timeout: 75_000 }, async function () {
    await assertResourceIsNotListed(this.page, this.baseUrl, "/signing-profiles", "Issuance Profiles", this.profileName);
    await assertResourceIsNotListed(this.page, this.baseUrl, "/certificate-authorities", "Certification Authorities", this.caName);
    await assertResourceIsNotListed(this.page, this.baseUrl, "/certificates", "Issued Certificates", this.commonName);
});
