import { After, Before, setDefaultTimeout } from '@cucumber/cucumber';

setDefaultTimeout(60_000);

Before(async function () {
  await this.startBrowser();
});

After(async function () {
  await this.stopBrowser();
});
