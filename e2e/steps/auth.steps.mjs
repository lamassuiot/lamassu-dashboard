import { Given } from "@cucumber/cucumber";
import { errors } from "playwright";

const requiredEnvironment = ["E2E_BASE_URL", "E2E_USERNAME", "E2E_PASSWORD"];

export function getEnvironment(suffix = "") {
    const environmentNames = suffix
        ? ["E2E_BASE_URL", `E2E_USERNAME_${suffix}`, `E2E_PASSWORD_${suffix}`]
        : requiredEnvironment;
    const missing = environmentNames.filter((name) => !process.env[name]);
    if (missing.length > 0) {
        throw new Error(`Missing E2E environment variables: ${missing.join(", ")}`);
    }

    return {
        baseUrl: process.env.E2E_BASE_URL.replace(/\/$/, ""),
        username: process.env[suffix ? `E2E_USERNAME_${suffix}` : "E2E_USERNAME"],
        password: process.env[suffix ? `E2E_PASSWORD_${suffix}` : "E2E_PASSWORD"],
    };
}

export async function loginWithCredentials(page, baseUrl, username, password) {
    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });

    const loginButton = page.getByRole("button", { name: "Login with Lamassu Identity", exact: true });
    await loginButton.waitFor({ state: "visible" });
    await loginButton.click();

    const usernameInput = page.locator('input[name="username"]');
    const passwordInput = page.locator('input[name="password"]');

    await usernameInput.waitFor({ state: "visible" });
    await usernameInput.fill(username);
    await passwordInput.fill(password);

    await Promise.all([
        page.waitForURL((url) => url.origin === new URL(baseUrl).origin && !url.pathname.includes("signin-callback"), { timeout: 60_000 }),
        page.getByRole("button", { name: "Sign in", exact: true }).click(),
    ]);

    const skipWelcomeButton = page.getByRole("button", { name: "Skip for now", exact: true });
    try {
        await skipWelcomeButton.waitFor({ state: "visible", timeout: 5_000 });
        await skipWelcomeButton.click();
    } catch (error) {
        if (!(error instanceof errors.TimeoutError)) {
            throw error;
        }
    }

    await page
        .locator('meta[name="description"][content="Manage and verify your X.509 certificates with LamassuIoT."]')
        .waitFor({ state: "attached" });
    await page.locator('a[href="/"][data-active="true"]').waitFor({ state: "visible" });
}

Given("I am logged in with the configured credentials", async function () {
    const { baseUrl, username, password } = getEnvironment();
    this.baseUrl = baseUrl;
    await loginWithCredentials(this.page, baseUrl, username, password);
});
