import { Given } from "@cucumber/cucumber";
import { errors } from "playwright";

const requiredEnvironment = ["E2E_BASE_URL", "E2E_USERNAME", "E2E_PASSWORD"];

function getEnvironment() {
    const missing = requiredEnvironment.filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing E2E environment variables: ${missing.join(", ")}`);
    }

    return {
        baseUrl: process.env.E2E_BASE_URL.replace(/\/$/, ""),
        username: process.env.E2E_USERNAME,
        password: process.env.E2E_PASSWORD,
    };
}

Given("I am logged in with the configured credentials", async function () {
    const { baseUrl, username, password } = getEnvironment();
    this.baseUrl = baseUrl;

    await this.page.goto(baseUrl, { waitUntil: "domcontentloaded" });

    const loginButton = this.page.getByRole("button", { name: "Login with Lamassu Identity", exact: true });
    await loginButton.waitFor({ state: "visible" });
    await loginButton.click();

    const usernameInput = this.page.locator('input[name="username"]');
    const passwordInput = this.page.locator('input[name="password"]');

    await usernameInput.waitFor({ state: "visible" });
    await usernameInput.fill(username);
    await passwordInput.fill(password);

    await Promise.all([
        this.page.waitForURL((url) => url.origin === new URL(baseUrl).origin && !url.pathname.includes("signin-callback"), { timeout: 60_000 }),
        this.page.getByRole("button", { name: "Sign in", exact: true }).click(),
    ]);

    const skipWelcomeButton = this.page.getByRole("button", { name: "Skip for now", exact: true });
    try {
        await skipWelcomeButton.waitFor({ state: "visible", timeout: 5_000 });
        await skipWelcomeButton.click();
    } catch (error) {
        if (!(error instanceof errors.TimeoutError)) {
            throw error;
        }
    }

    await this.page
        .locator('meta[name="description"][content="Manage and verify your X.509 certificates with LamassuIoT."]')
        .waitFor({ state: "attached" });
    await this.page.locator('a[href="/"][data-active="true"]').waitFor({ state: "visible" });
});
