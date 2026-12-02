import { World, setWorldConstructor } from '@cucumber/cucumber';
import { chromium } from 'playwright';

export class DashboardWorld extends World {
  browser;
  context;
  page;
  profileName;

  async startBrowser() {
    this.browser = await chromium.launch({
      headless: process.env.HEADED !== 'true',
    });
    this.context = await this.browser.newContext();
    this.page = await this.context.newPage();
  }

  async stopBrowser() {
    await this.userBContext?.close();
    await this.context?.close();
    await this.browser?.close();
  }
}

setWorldConstructor(DashboardWorld);
