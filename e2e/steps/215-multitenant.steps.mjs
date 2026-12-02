import { Then, When } from "@cucumber/cucumber";
import { getEnvironment, loginWithCredentials } from "./auth.steps.mjs";

async function requestCertificateForTenant(page, tenantId, serialNumber, method, suffix = "", body) {
    return page.evaluate(
        async ({ tenantId: selectedTenantId, serial, requestMethod, requestSuffix, requestBody }) => {
            const config = window.lamassuConfig;
            const authority = config?.LAMASSU_AUTH_AUTHORITY;
            const clientId = config?.LAMASSU_AUTH_CLIENT_ID || "frontend";
            const storedUser = authority ? window.localStorage.getItem(`oidc.user:${authority}:${clientId}`) : null;
            const accessToken = storedUser ? JSON.parse(storedUser).access_token : null;
            const headers = {
                "X-Tenant-ID": selectedTenantId,
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                ...(requestBody ? { "Content-Type": "application/json" } : {}),
            };
            const apiBase = `${config?.LAMASSU_API || ""}/ca/v1`;
            const response = await fetch(`${apiBase}/certificates/${encodeURIComponent(serial)}${requestSuffix}`, {
                method: requestMethod,
                headers,
                body: requestBody,
            });
            return { status: response.status, ok: response.ok };
        },
        {
            tenantId,
            serial: serialNumber,
            requestMethod: method,
            requestSuffix: suffix,
            requestBody: body,
        },
    );
}

function assertTenantRequestDenied(result, action) {
    if (result.ok || result.status < 400) {
        throw new Error(`${action} unexpectedly succeeded for the other tenant (HTTP ${result.status}).`);
    }
}

async function switchToTenant(page, tenantId) {
    const userButton = page.getByRole("button", { name: /\/ TENANT-/ });
    await userButton.click();

    const tenantSelector = page.getByRole("combobox", { name: "Select tenant" });
    await tenantSelector.click();
    await page.getByRole("option", { name: tenantId, exact: true }).click();

    await page.getByRole("button", { name: new RegExp(tenantId) }).waitFor({ state: "visible" });
}

When("I switch to tenant {string}", async function (tenantId) {
    await switchToTenant(this.page, tenantId);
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

Then("the certificate from the other tenant should be inaccessible", { timeout: 75_000 }, async function () {
    if (!this.certificateSerialNumber || !this.certificateDetailsPath) {
        throw new Error("The created certificate details URL was not captured.");
    }

    await this.page.goto(`${this.baseUrl}${this.certificateDetailsPath}`, { waitUntil: "domcontentloaded" });
    await this.page
        .getByRole("alert")
        .getByText("Error Loading Data", { exact: true })
        .waitFor({ state: "visible" });
    await this.page.getByText(new RegExp(`Certificate Error: Certificate with Serial Number .* not found\\.`)).waitFor({ state: "visible" });

    const serialNumber = this.certificateSerialNumber;
    const tenantId = "TENANT-PRUEBA2";
    const certificateRead = await requestCertificateForTenant(this.page, tenantId, serialNumber, "GET");
    assertTenantRequestDenied(certificateRead, "View details");
    // assertTenantRequestDenied(
    //     await requestCertificateForTenant(this.page, tenantId, serialNumber, "GET"),
    //     "OCSP check certificate access",
    // );
    assertTenantRequestDenied(
        await requestCertificateForTenant(
            this.page,
            tenantId,
            serialNumber,
            "PUT",
            "/status",
            JSON.stringify({
                status: "REVOKED",
                revocation_reason: "KeyCompromise",
            }),
        ),
        "Revoke certificate",
    );
    assertTenantRequestDenied(await requestCertificateForTenant(this.page, tenantId, serialNumber, "GET"), "Download PEM certificate access");
});

When("the second configured user opens the dashboard", async function () {
    const { baseUrl, username, password } = getEnvironment("B");
    this.userBContext = await this.browser.newContext();
    this.userBPage = await this.userBContext.newPage();
    await loginWithCredentials(this.userBPage, baseUrl, username, password);
});

Then("the second user cannot access the first user's resources through tenant {string}", { timeout: 75_000 }, async function (tenantId) {
    await assertResourceIsNotListed(this.userBPage, this.baseUrl, "/signing-profiles", "Issuance Profiles", this.profileName);
    await assertResourceIsNotListed(this.userBPage, this.baseUrl, "/certificate-authorities", "Certification Authorities", this.caName);
    await assertResourceIsNotListed(this.userBPage, this.baseUrl, "/certificates", "Issued Certificates", this.commonName);

    await this.userBPage.goto(`${this.baseUrl}${this.certificateDetailsPath}`, { waitUntil: "domcontentloaded" });
    await this.userBPage
        .getByRole("alert")
        .getByText("Error Loading Data", { exact: true })
        .waitFor({ state: "visible" });

    assertTenantRequestDenied(
        await requestCertificateForTenant(this.userBPage, tenantId, this.certificateSerialNumber, "GET"),
        "View details through an unauthorized tenant",
    );
});
