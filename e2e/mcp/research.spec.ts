import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"]) {
  test(`permanent research deletion requires confirmation in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`/research.html?theme=${theme}`);
    await page
      .getByRole("button", { name: /^Delete research account / })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", {
        name: "Delete research account permanently?",
      }),
    ).toBeVisible();
    await expect(
      dialog.getByText(/All successful, failed and pending refresh records/),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Keep account" }),
    ).toBeFocused();
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem("research-delete-request"),
      ),
    ).toBeNull();
    await page.screenshot({
      path: testInfo.outputPath(`delete-research-${theme}.png`),
      fullPage: true,
    });
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await dialog.getByRole("button", { name: "Keep account" }).click();
    await expect(dialog).not.toBeVisible();
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem("research-delete-request"),
      ),
    ).toBeNull();
    await page
      .getByRole("button", { name: /^Delete research account / })
      .click();
    await dialog
      .getByRole("button", { name: "Delete account and all research" })
      .click();
    await expect(
      dialog.getByRole("button", { name: "Deleting…" }),
    ).toBeDisabled();
    await expect(dialog).not.toBeVisible();
    expect(
      JSON.parse(
        (await page.evaluate(() =>
          sessionStorage.getItem("research-delete-request"),
        ))!,
      ),
    ).toEqual({
      accountId: "11111111-1111-4111-8111-111111111111",
      version: 1,
    });
    expect(
      await page.evaluate(() =>
        sessionStorage.getItem("research-router-refresh"),
      ),
    ).toBe("true");
    await expect(page).toHaveURL(/\/app\/social\/research$/);
  });
}
test("failed deletion preserves confirmation and viewers cannot delete research", async ({
  page,
}) => {
  await page.goto("/research.html?deleteFail=1");
  await page.getByRole("button", { name: /^Delete research account / }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "Delete account and all research" })
    .click();
  await expect(dialog.getByRole("alert")).toContainText(
    "This research account changed",
  );
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Delete account and all research" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("research-router-refresh"),
    ),
  ).toBeNull();
  await page.goto("/research.html?readonly=1");
  await expect(
    page.getByRole("button", { name: /^Delete research account / }),
  ).toHaveCount(0);
});

test("owners can rediscover source accounts without another OAuth flow", async ({
  page,
}) => {
  await page.goto("/research.html");
  await page.getByRole("button", { name: "Find Instagram sources" }).click();
  await expect(
    page.getByRole("button", { name: "Checking sources…" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("status").getByText(/Found 1 Instagram source account/),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("research-sources-checked"),
    ),
  ).toBe("true");
  await expect(page).toHaveURL(/research.html$/);
  await page.goto("/research.html?readonly=1");
  await expect(
    page.getByRole("button", { name: "Find Instagram sources" }),
  ).toHaveCount(0);
});

for (const theme of ["light", "dark"]) {
  test(`authorization failure has a visible recovery alert in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.goto(
      `/research.html?theme=${theme}&authFailed=1&failure=account_discovery&disconnected=1`,
    );
    const alert = page.getByRole("alert");
    await expect(
      alert.getByRole("heading", {
        name: "Authorized accounts could not be loaded",
      }),
    ).toBeVisible();
    await expect(alert.getByText(/Check Page access/)).toBeVisible();
    await expect(alert.getByText(/Support reference:/)).toBeVisible();
    await expect(
      alert.getByRole("link", { name: "Try authorization again" }),
    ).toHaveAttribute("href", "/api/social/research/authorize");
    expect(
      await alert.evaluate((el) => getComputedStyle(el).borderLeftWidth),
    ).toBe("4px");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`research-auth-error-${theme}.png`),
      fullPage: true,
    });
  });
}
test("authorization success is distinct from errors and viewers cannot retry", async ({
  page,
}) => {
  await page.goto("/research.html?authConnected=1");
  await expect(
    page
      .getByRole("status")
      .getByRole("heading", { name: "Research access authorized" }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.goto("/research.html?authFailed=1&readonly=1");
  await expect(
    page
      .getByRole("alert")
      .getByRole("heading", { name: "Research authorization failed" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Try authorization again" }),
  ).toHaveCount(0);
});

for (const theme of ["light", "dark"])
  for (const width of [390, 768, 1440]) {
    test(`research is responsive and usable in ${theme} at ${width}px`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/research.html?theme=${theme}`);
      await expect(
        page.getByRole("heading", { name: "Account research", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Format comparison" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          "Private insights are not available. Missing counts are unknown, not zero.",
        ),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const select = await page
        .getByRole("combobox", { name: "Your authorized Instagram source" })
        .boundingBox();
      const refresh = await page
        .getByRole("button", { name: "Refresh research", exact: true })
        .boundingBox();
      expect(select?.height).toBe(40);
      expect(refresh?.height).toBe(40);
      if (width >= 640)
        expect(Math.abs(select!.y - refresh!.y)).toBeLessThanOrEqual(1);
      await page.screenshot({
        path: testInfo.outputPath(`research-${theme}-${width}.png`),
        fullPage: true,
      });
    });
  }
test("manual refresh shows progress and sends the exact selected source", async ({
  page,
}) => {
  await page.goto("/research.html");
  await page
    .getByRole("button", { name: "Refresh research", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Refreshing research…" }),
  ).toBeDisabled();
  await expect(
    page.getByText("Observation saved. Comparisons now use this snapshot."),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("research-refreshed")!),
    ),
  ).toMatchObject({
    accountId: "11111111-1111-4111-8111-111111111111",
    sourceId: "42",
  });
});
test("access failure preserves the previous observations and gives feedback", async ({
  page,
}) => {
  await page.goto("/research.html?fail=1");
  await page
    .getByRole("button", { name: "Refresh research", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Meta App Review access is required",
  );
  await expect(
    page.getByText("Useful work, shared consistently."),
  ).toBeVisible();
});
test("add-account dialog saves the Facebook Page id with clear manual-refresh semantics", async ({
  page,
}) => {
  await page.goto("/research.html");
  await page.getByRole("button", { name: "Add research account" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Saving an account does not fetch posts");
  await dialog.getByRole("combobox", { name: "Platform" }).click();
  await page.getByRole("option", { name: "Facebook", exact: true }).click();
  await dialog.getByLabel("Account label").fill("Business Page");
  await dialog
    .getByLabel("Facebook Page link or name")
    .fill("https://facebook.com/BusinessPage");
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Find Page", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: /Finding Pages/ }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: /Business Page https/ }).click();
  await dialog.getByRole("button", { name: "Save account" }).click();
  await expect(dialog).not.toBeVisible();
  expect(
    await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("research-added")!),
    ),
  ).toMatchObject({
    platform: "facebook",
    identifier: "12345",
    name: "Business Page",
  });
});
test("viewer has no authorization, add or archive mutation controls", async ({
  page,
}) => {
  await page.goto("/research.html?readonly=1");
  await expect(
    page.getByRole("button", { name: "Add research account" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Archive", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Refresh research", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Reconnect Meta research" }),
  ).toHaveCount(0);
});
test("research disconnect requires its own confirmation and keeps publishing distinct", async ({
  page,
}) => {
  await page.goto("/research.html");
  await page
    .getByRole("button", { name: "Disconnect research", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("publishing connections stay available");
  await dialog.getByRole("button", { name: "Keep connected" }).click();
  await expect(dialog).not.toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem("research-disconnected")),
  ).toBeNull();
  await page
    .getByRole("button", { name: "Disconnect research", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Disconnect research", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem("research-disconnected")),
  ).toBe("true");
});
test("disabled deployment explains setup and prevents research actions", async ({
  page,
}) => {
  await page.goto("/research.html?disabled=1");
  await expect(
    page.getByText(/Social research is not enabled on this deployment/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Refresh research", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Reconnect Meta research" }),
  ).toHaveCount(0);
});

for (const theme of ["light", "dark"]) {
  test(`research media previews are transient, responsive and user-controlled in ${theme}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 900 });
    const requested: string[] = [];
    await page.route("https://*.fbcdn.net/**", async (route) => {
      requested.push(route.request().url());
      await route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#d3eadb"/><text x="40" y="400" font-size="32">Research preview</text></svg>',
      });
    });
    await page.goto(`/research.html?media=1&theme=${theme}`);
    expect(requested).toHaveLength(0);
    await expect(
      page.getByText("Useful work, shared consistently."),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Load media previews", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /Loading previews/ }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Reload media previews" }),
    ).toBeEnabled();
    await expect(
      page.getByRole("img", { name: "Example studio profile photo" }),
    ).toBeVisible();
    expect(requested.some((url) => url.endsWith(".mp4"))).toBe(false);
    expect(requested.some((url) => url.endsWith("slide-two.jpg"))).toBe(false);
    const carousel = page.getByRole("region", { name: "Post 3 media" });
    await carousel.scrollIntoViewIfNeeded();
    await expect(
      carousel.getByRole("img", { name: "Post 3, slide 1", exact: true }),
    ).toBeVisible();
    await expect(
      carousel.getByRole("button", { name: "Previous media" }),
    ).toBeDisabled();
    await carousel.getByRole("button", { name: "Next media" }).click();
    await expect(
      carousel.getByRole("img", { name: "Post 3, slide 2", exact: true }),
    ).toBeVisible();
    await carousel.getByRole("button", { name: "Next media" }).click();
    await expect(
      carousel.getByText("Meta did not provide a playable video.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      carousel.getByRole("button", { name: "Next media" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Load video", exact: true }).click();
    const video = page.locator("video");
    await expect(video).toHaveAttribute("preload", "none");
    await expect(video).toHaveAttribute("src", /clip.mp4$/);
    expect(requested.some((url) => url.endsWith(".mp4"))).toBe(false);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).filter((key) => /preview/i.test(key)),
      ),
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`research-previews-${theme}.png`),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
test("preview failure preserves observations and retries; broken links have recovery", async ({
  page,
}) => {
  await page.goto("/research.html?previewFail=1");
  await page
    .getByRole("button", { name: "Load media previews", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Your saved research is unchanged",
  );
  await expect(
    page.getByRole("button", { name: "Load media previews", exact: true }),
  ).toBeEnabled();
  await expect(
    page.getByRole("heading", { name: "Format comparison" }),
  ).toBeVisible();
  await page.route("https://*.fbcdn.net/**", (route) =>
    route.fulfill({ status: 403, body: "expired" }),
  );
  await page.goto("/research.html");
  await page
    .getByRole("button", { name: "Load media previews", exact: true })
    .click();
  const image = page.getByRole("article").nth(1);
  await image.scrollIntoViewIfNeeded();
  await expect(
    image.getByText("Image unavailable or link expired.", { exact: false }),
  ).toBeVisible();
  await expect(
    image.getByRole("link", { name: "Open source post 2" }),
  ).toHaveAttribute("href", /instagram.com/);
  await page.goto("/research.html?readonly=1");
  await expect(
    page.getByRole("button", { name: "Load media previews", exact: true }),
  ).toBeDisabled();
});

test("Facebook lookup failures preserve user input and never save an account", async ({
  page,
}) => {
  await page.goto("/research.html?lookupFail=1");
  await page.getByRole("button", { name: "Add research account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Platform" }).click();
  await page.getByRole("option", { name: "Facebook", exact: true }).click();
  await dialog.getByLabel("Account label").fill("My competitor");
  await dialog
    .getByLabel("Facebook Page link or name")
    .fill("facebook.com/example");
  await dialog.getByRole("button", { name: "Find Page", exact: true }).click();
  await expect(
    dialog.getByRole("heading", { name: "Meta research access is restricted" }),
  ).toBeVisible();
  await expect(dialog.getByRole("alert")).toContainText("test-ref");
  await expect(dialog.getByLabel("Account label")).toHaveValue("My competitor");
  await expect(dialog.getByLabel("Facebook Page link or name")).toHaveValue(
    "facebook.com/example",
  );
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeDisabled();
  expect(
    await page.evaluate(() => sessionStorage.getItem("research-added")),
  ).toBeNull();
});
test("editing the Facebook lookup clears a confirmed Page and prevents stale saving", async ({
  page,
}) => {
  await page.goto("/research.html");
  await page.getByRole("button", { name: "Add research account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Platform" }).click();
  await page.getByRole("option", { name: "Facebook", exact: true }).click();
  await dialog.getByLabel("Facebook Page link or name").fill("Studio");
  await dialog.getByRole("button", { name: "Find Page", exact: true }).click();
  await dialog.getByRole("button", { name: /Business Page https/ }).click();
  await expect(dialog.getByLabel("Account label")).toHaveValue("Business Page");
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeEnabled();
  await dialog.getByLabel("Facebook Page link or name").fill("Different Page");
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Find Page", exact: true }).click();
  await dialog.getByRole("button", { name: /Business Page https/ }).click();
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeEnabled();
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Add research account" }).click();
  await expect(
    dialog.getByRole("button", { name: "Save account" }),
  ).toBeDisabled();
});

for (const theme of ["light", "dark"]) {
  test(`Facebook Page picker fits mobile in ${theme} and reports empty matches`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/research.html?theme=${theme}&lookupEmpty=1`);
    await page.getByRole("button", { name: "Add research account" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Platform" }).click();
    await page.getByRole("option", { name: "Facebook", exact: true }).click();
    await dialog.getByLabel("Facebook Page link or name").fill("Missing Page");
    await dialog
      .getByRole("button", { name: "Find Page", exact: true })
      .click();
    await expect(
      dialog.getByText("No matching Pages were returned by Meta.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Save account" }),
    ).toBeDisabled();
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`facebook-picker-${theme}.png`),
    });
  });
}
test("expired lookup shows a reconnect action only for the workspace owner", async ({
  page,
}) => {
  await page.goto("/research.html?lookupExpired=1");
  await page.getByRole("button", { name: "Add research account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Platform" }).click();
  await page.getByRole("option", { name: "Facebook", exact: true }).click();
  await dialog.getByLabel("Facebook Page link or name").fill("Studio");
  await dialog.getByRole("button", { name: "Find Page", exact: true }).click();
  await expect(
    dialog.getByRole("button", { name: "Reconnect research access" }),
  ).toHaveAttribute("href", "/api/social/research/authorize");
});
