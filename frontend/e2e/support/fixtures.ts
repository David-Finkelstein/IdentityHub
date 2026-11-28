import { test as base } from '@playwright/test';
import {
  installApiMocks,
  userWithJira,
  userWithoutJira,
  type MockApiOptions,
} from './mock-api';

type Fixtures = {
  mockApi: (options?: MockApiOptions) => Promise<void>;
  loginPath: string;
};

export const test = base.extend<Fixtures>({
  mockApi: async ({ page }, use) => {
    await use(async (options) => {
      await installApiMocks(page, options);
    });
  },
  loginPath: '/login',
  page: async ({ page }, use) => {
    page.on('pageerror', (err) => {
      console.error(`[pageerror] ${err.message}`);
    });
    await use(page);
  },
});

export { expect } from '@playwright/test';

export async function openAsUser(
  page: import('@playwright/test').Page,
  options: MockApiOptions = { user: userWithJira },
) {
  await installApiMocks(page, options);
  await page.goto('/');
}

export { userWithJira, userWithoutJira };