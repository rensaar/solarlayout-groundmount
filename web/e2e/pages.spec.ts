import { fill, plural } from "../application/projects/view";
import { messages, pageTitle } from "../lib/messages";
import {
  signInAsStaffUser,
  signInAsTestUser,
  signInWithNoName,
} from "./clerk-stand-in";
import {
  expectAccessible,
  expectImagery,
  expectNoSidewaysScroll,
  archive,
  discardDraft,
  imageryRequests,
  needsType,
  ownProject,
  startDraft,
  startEdit,
  useTheme,
  valueOf,
} from "./helpers";
import { expect, test } from "./test";

// Key screens: each loads in the chosen theme with its h1 and title, shows
// the API's data, and axe passes. How Clerk's forms behave is Clerk's to test;
// that they wear our look is checked in clerk-look.spec.ts. A stand-in
// answers for Clerk (e2e/clerk-stand-in.ts).
for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await useTheme(page, theme);
    });

    test("/ renders and is accessible", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.home.title,
      );
      await expect(page).toHaveTitle(messages.app.title);
      await expectAccessible(page);
      expect(errors).toEqual([]);
    });

    test("/account shows the caller's IDs from the API", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/account");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        messages.account.title,
      );
      await expect(page).toHaveTitle(pageTitle(messages.account.title));
      // The contract's example for GET /v1/me, served by e2e/mock-api.ts.
      const you = page.getByRole("region", { name: messages.account.you });
      await expect(valueOf(you, messages.account.userId)).toContainText(
        "usr_01kc7v2m3n4p5q6r7s8t9v0w1x",
      );
      const organisation = page.getByRole("region", {
        name: messages.account.organisation,
      });
      await expect(
        valueOf(organisation, messages.account.organisationId),
      ).toContainText("ten_01kc7v2m3n4p5q6r7s8t9v0w1y");
      await expect(valueOf(organisation, messages.account.role)).toContainText(
        messages.account.roles.admin,
      );
      await expectAccessible(page);
    });

    test("/projects lists the organisation's projects", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects");
      const p = messages.projects;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
      await expect(page).toHaveTitle(pageTitle(p.title));
      // The contract's examples, served by e2e/mock-api.ts: a table from
      // tablet up, a record list on phones, either way a link per project.
      const bhadla = page
        .getByRole("link", { name: "Bhadla Phase 2" })
        .filter({ visible: true });
      await expect(bhadla).toHaveAttribute(
        "href",
        "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z",
      );
      await expect(
        page.getByText("50 MW").filter({ visible: true }),
      ).toBeVisible();
      // The example's role may create projects.
      await expect(page.getByRole("link", { name: p.new })).toBeVisible();
      // The example has a next page: on the first page, only "next" leads on,
      // carrying the list's state and the API's cursor.
      const pager = page.getByRole("navigation", { name: p.pages });
      await expect(
        pager.getByRole("link", { name: p.firstPage }),
      ).toHaveAttribute("aria-disabled", "true");
      await expect(
        pager.getByRole("link", { name: p.nextPage }),
      ).toHaveAttribute(
        "href",
        "/projects?state=active&cursor=AZ0sXgnL7xqm5mSFpwVJhQ",
      );
      await expectAccessible(page);
    });

    test("/projects/{id} opens the project for editing", async ({ page }) => {
      await signInAsTestUser(page);
      await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z");
      const f = messages.projects.form;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Bhadla Phase 2",
      );
      await expect(page).toHaveTitle(pageTitle(messages.projects.edit.title));
      await expect(page.getByRole("textbox", { name: f.name })).toHaveValue(
        "Bhadla Phase 2",
      );
      await expect(page.getByRole("textbox", { name: f.notes })).toHaveValue(
        "Land survey due in January.",
      );
      await expectAccessible(page);
    });

    test("/projects/{id} shows an archived project to read", async ({
      page,
    }) => {
      const id = ownProject();
      await archive(id);
      await signInAsTestUser(page);
      await page.goto(`/projects/${id}`);
      const m = messages.projects;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Bhadla Phase 2",
      );
      const contract = page.getByRole("region", {
        name: m.form.contract.title,
      });
      await expect(valueOf(contract, m.form.kind)).toHaveText(
        m.form.kinds.tender.name,
      );
      await expect(valueOf(contract, m.form.capacity)).toHaveText("50 MW");
      await expectAccessible(page);
    });

    test("/projects/{id}/site shows the site from the API", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      const tiles = imageryRequests(page);
      await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/site");
      const p = messages.site.page;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.title);
      await expect(page).toHaveTitle(pageTitle(p.title));
      // The contract's examples: revision 1, with plot P1 and line TL.
      // Scoped to main: while the page streams, Next.js holds a hidden copy
      // outside it for a moment, and strict mode counts hidden elements.
      await expect(
        page.getByRole("main").getByText("Bhadla Phase 2 · revision 1"),
      ).toBeVisible();
      await expect(page.getByText("P1", { exact: true }).first()).toBeVisible();
      // TL's voltage is not known, so the summary flags it to show on the map.
      await expect(page.getByRole("button", { name: /\bTL$/ })).toBeVisible();
      // The project has a change in progress, so the page offers only that.
      await expect(
        page.getByRole("button", { name: messages.site.inReview.action }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: messages.site.change.action }),
      ).toHaveCount(0);
      await expectImagery(tiles);
      await expectAccessible(page);
    });

    test("/projects/{id}/imports/{id} shows the draft from the API", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      const tiles = imageryRequests(page);
      await page.goto(
        "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/imports/simp_01kc7v2m3n4p5q6r7s8t9v0w1z",
      );
      const r = messages.site.review;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(r.title);
      await expect(page).toHaveTitle(pageTitle(r.title));
      // The contract's "inReview" example: from Solapur.kmz.
      await expect(page.getByText(/Solapur\.kmz/).first()).toBeVisible();
      // Its plot P5 has an open defect, so the import asks about that first.
      const { question } = messages.site.wizard;
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(
        question.first,
      );
      await expect(
        page.getByRole("main").getByText("P5").first(),
      ).toBeVisible();
      await expectImagery(tiles);
      await expectAccessible(page);
    });

    test("/equipment/pv-modules lists the organisation's modules", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/pv-modules");
      const e = messages.equipment;
      const k = e.kinds["pv-modules"];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(k.title);
      await expect(page).toHaveTitle(pageTitle(k.title));
      // The contract's example, served by e2e/mock-api.ts.
      await expect(
        page
          .getByRole("link", { name: "144HC-585 M10 NTYP SL Bifacial" })
          .filter({ visible: true }),
      ).toHaveAttribute(
        "href",
        "/equipment/pv-modules/modl_01kc7v2m3n4p5q6r7s8t9v0w1z",
      );
      // The next page keeps the catalog and carries the API's cursor.
      const pager = page
        .getByRole("navigation", { name: e.list.pages })
        .filter({ visible: true });
      await expect(
        pager.getByRole("link", { name: e.list.nextPage }),
      ).toHaveAttribute(
        "href",
        "/equipment/pv-modules?catalog=tenant&cursor=AZ0sXgnL7xqm5mSFpwVJhQ",
      );
      await expectAccessible(page);
    });

    test("/equipment/inverters/{id} shows the spec from the API", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/inverters/invrt_01kc7v2m3n4p5q6r7s8t9v0w1z");
      const e = messages.equipment;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "CPS SCH350KTL-DO/US-800",
      );
      await expect(page).toHaveTitle(pageTitle(e.kinds.inverters.one));
      const spec = page.getByRole("region", { name: e.detail.spec });
      await expect(valueOf(spec, e.spec.inverter.nominalAcPower)).toContainText(
        "350",
      );
      await expectAccessible(page);
    });

    test("/equipment/pv-modules/import renders and is accessible", async ({
      page,
    }) => {
      await signInAsTestUser(page);
      await page.goto("/equipment/pv-modules/import");
      const k = messages.equipment.kinds["pv-modules"];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        k.import,
      );
      await expect(page).toHaveTitle(pageTitle(k.import));
      await expectAccessible(page);
    });

    test("/admin opens the staff admin console", async ({ page }) => {
      await signInAsStaffUser(page);
      await page.goto("/admin");
      const a = messages.admin;
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(a.title);
      await expect(page).toHaveTitle(pageTitle(a.title));
      await expectAccessible(page);
    });
  });
}

test("the footer's theme switch sets the theme and keeps it", async ({
  page,
}) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const themes = footer.getByRole("radiogroup", { name: messages.theme.label });
  const dark = themes.getByRole("radio", { name: messages.theme.dark });
  // Each option is an icon; its word is there for screen readers. A person
  // clicks the segment, which is the radio's label.
  await footer
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: messages.theme.dark }) })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(dark).toBeChecked();
  // The brand in the site bar links home.
  await expect(
    page.getByRole("banner").getByRole("link", { name: messages.app.name }),
  ).toHaveAttribute("href", "/");
  // On reload ThemeScript sets it from the head, before React runs.
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForSelector("body", { state: "attached" });
  expect(
    await page.evaluate(() => document.documentElement.dataset.theme),
  ).toBe("dark");
});

test("the skip link passes the bar to the page", async ({ page }) => {
  await page.goto("/");
  const skip = page.getByRole("link", { name: messages.nav.skipToContent });
  // Hidden until a keyboard reaches it; it is the first thing it reaches.
  await expect(skip).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
});

test("the site bar's way in follows sign-in", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("banner");
  await expect(
    bar.getByRole("link", { name: messages.nav.signUp }),
  ).toBeVisible();
  // Signed in, the dashboard is the 1 way in: no sign-in or sign-up beside it.
  await signInAsTestUser(page);
  await page.goto("/");
  await expect(
    bar.getByRole("link", { name: messages.nav.dashboard }),
  ).toHaveAttribute("href", "/projects");
  await expect(
    bar.getByRole("link", { name: messages.nav.signUp }),
  ).toHaveCount(0);
  await expect(
    bar.getByRole("link", { name: messages.nav.signIn }),
  ).toHaveCount(0);
});

// Next.js keeps a page's state while it is hidden (Cache Components), so a
// window left open on the site page would still be open, mid-import, when
// the person comes back (#56).
test("the site page's import window is closed when the person comes back", async ({
  page,
}) => {
  await signInAsTestUser(page);
  // The contract's project with no change in progress, so a file can be imported.
  await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w2a");
  const site = page.getByRole("link", { name: messages.site.open });
  await site.click();
  await expect(page).toHaveURL(/\/site$/);
  await page
    .getByRole("button", { name: messages.site.change.action })
    .filter({ visible: true })
    .click();
  await page
    .getByRole("menuitem", { name: messages.site.change.replace })
    .click();
  const window = page.getByRole("dialog", {
    name: messages.site.page.importDialog.title,
  });
  await expect(window).toBeVisible();
  await page.goBack();
  await site.click();
  await expect(page).toHaveURL(/\/site$/);
  await expect(window).toHaveCount(0);
});

test("a person whose account has no name finds their own revisions", async ({
  page,
}) => {
  await signInWithNoName(page);
  await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/site");
  const { panels, me } = messages.site.page;
  await page.getByRole("tab", { name: panels.revisions }).click();
  await expect(
    page.getByRole("tabpanel", { name: panels.revisions }).getByText(me),
  ).toBeVisible();
});

test("a corrected file has 1 screen: what it changes, and Save", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = "01kc7v2m3n4p5q6r7s8t9v0w2a";
  await page.goto(`/projects/prj_${id}/imports/simp_${id}`);
  const { edit, wizard } = messages.site;
  const { changes } = wizard;
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    changes.title,
  );
  await expect(
    page.getByRole("button", { name: edit.save, exact: true }),
  ).toBeEnabled();

  // The contract's changes: Plot 1 is corrected, and Farm road is removed.
  const group = (name: string) =>
    page.getByRole("button", { name: new RegExp(`^${name}`) });
  await group(changes.groups.corrected).click();
  await expect(group(changes.groups.fix)).toHaveCount(0);
  await page.getByRole("button", { name: /^Plot 1/ }).click();
  await expect(page.getByLabel(changes.match.label)).toHaveValue("1");
  await expectAccessible(page);
});

test("the last step leads to the shapes of the file that nobody marked, and back", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await needsType(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { boundary, changes, check, choose } = messages.site.wizard;
  const { information } = changes.groups;
  const button = (name: string | RegExp) => page.getByRole("button", { name });
  await button(new RegExp(`^${information}`)).click();
  await button(plural(18, check.notice.unmarked)).click();
  await expect(page.getByRole("region", { name: choose.shapes })).toBeVisible();
  await expectAccessible(page);
  await button(boundary.next).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(check.title);
});

test("an import with a type missing asks for it on the last step", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await needsType(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { edit, shape, wizard } = messages.site;
  const { reason, type } = wizard.changes;
  const save = page.getByRole("button", { name: edit.save, exact: true });
  // Scoped to main: while the page streams, Next.js holds a hidden copy.
  const main = page.getByRole("main");
  await expect(save).toBeDisabled();
  await expect(main.getByText(plural(2, reason["no-type"]))).toBeVisible();
  await expectAccessible(page);

  // The contract's 2 shapes, each asked for its type in its own row.
  const typeOf = (name: string) =>
    page.getByLabel(fill(type.label, { name }), { exact: true });
  await typeOf("TL").selectOption({ label: shape.type["transmission-line"] });
  await expect(main.getByText(plural(1, reason["no-type"]))).toBeVisible();
  await typeOf("P5").selectOption({ label: shape.type.building });
  await expect(save).toBeEnabled();
});

// The answer to an action brings the page that it opens. Asked for again, the
// page of a large draft costs the backend its memory twice.
test("an import opens its review once, and the project once when it is discarded", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const { change, page: site, review, wizard } = messages.site;
  const id = ownProject();
  await discardDraft(id);
  await page.route("https://storage.example.com/**", (route) =>
    route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.goto(`/projects/${id}`);
  await page.getByRole("button", { name: change.action }).click();
  await page.getByRole("menuitem", { name: change.replace }).click();
  const opened: string[] = [];
  page.on("request", (request) => {
    const asked = request.headers();
    if (
      request.method() === "GET" &&
      asked.rsc &&
      !asked["next-router-prefetch"]
    )
      opened.push(new URL(request.url()).pathname);
  });
  await page
    .getByRole("dialog", { name: site.importDialog.title })
    .locator("input[type=file]")
    .setInputFiles({
      name: "Solapur.kmz",
      mimeType: "application/vnd.google-earth.kmz",
      buffer: Buffer.from("PK"),
    });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    review.title,
  );
  await page.waitForLoadState("networkidle");
  expect(opened).toEqual([]);

  await page.getByRole("button", { name: review.more }).click();
  await page.getByRole("menuitem", { name: review.discardMenu }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: wizard.discard.action })
    .click();
  await expect(page).toHaveURL(`/projects/${id}`);
  await page.waitForLoadState("networkidle");
  expect(opened).toEqual([]);
});

// A message about a change that the person has since put right says nothing true
// (hand test of #103).
test("a refused change's message goes when the person makes the next change", async ({
  page,
}) => {
  await signInAsTestUser(page);
  await page.goto(
    "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/imports/simp_01kc7v2m3n4p5q6r7s8t9v0w1z",
  );
  const undo = page.getByRole("button", {
    name: messages.site.wizard.undo,
    exact: true,
  });
  const refused = page.getByText(messages.site.review.stale, { exact: true });
  await undo.click();
  await expect(refused).toBeVisible();

  // The next change is still on its way: no answer has come to replace the message.
  let send = () => {};
  const sent = new Promise<void>((resolve) => (send = resolve));
  await page.route("**/imports/*", async (route) => {
    if (route.request().method() === "POST") await sent;
    await route.continue();
  });
  await undo.click();
  await expect(refused).toHaveCount(0);
  send();
  await expect(refused).toBeVisible();
});

// The public pages share the full site bar, which folds into a menu on phones.
for (const path of ["/", "/build"]) {
  test(`${path} fits the width @layout`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
}

test("a signed-out visit to an app page goes to sign-in", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=.*%2Faccount/);
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=.*%2Fprojects/);
});

test("an unknown address is a 404 with a way home", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    messages.states.pageNotFound,
  );
  await expectAccessible(page);
  await page.getByRole("link", { name: messages.states.goHome }).click();
  await expect(page).toHaveURL("/");
});

test("a capacity that is not a number is refused, not dropped", async ({
  page,
}) => {
  await signInAsTestUser(page);
  await page.goto("/projects/new");
  const p = messages.projects;
  const capacity = page.getByRole("textbox", { name: p.form.capacity });
  await page.getByRole("textbox", { name: p.form.name }).fill("Bhadla");
  await capacity.fill("fifty");
  await page.getByRole("button", { name: p.create.submit }).click();
  await expect(page.getByText(p.form.errors.invalid)).toBeVisible();
  await expect(capacity).toHaveValue("fifty");
});

// Next.js keeps a page while it is hidden, so the second visit is one that
// the page is shown for again, not made for.
test("Edit project opens the project with the cursor in its name, each time", async ({
  page,
}) => {
  await signInAsTestUser(page);
  await page.goto("/projects");
  const p = messages.projects;
  const actions = page.getByRole("button", {
    name: fill(p.actionsFor, { name: "Bhadla Phase 2" }),
  });
  const name = page.getByRole("textbox", { name: p.form.name });
  for (const visit of ["first", "second"]) {
    await actions.click();
    await page.getByRole("menuitem", { name: p.editProject }).click();
    await expect(name, `${visit} visit`).toBeFocused();
    await expect(name, `${visit} visit`).toBeInViewport();
    await page.goBack();
  }
});

// The site is above the name, and on a phone it fills the screen.
test("a project opened to edit shows its name at each width @layout", async ({
  page,
}) => {
  await signInAsTestUser(page);
  await page.goto("/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z?edit");
  const name = page.getByRole("textbox", { name: messages.projects.form.name });
  await expect(name).toBeFocused();
  await expect(
    page.getByRole("region", { name: messages.site.title }),
  ).toBeAttached();
  await expect(name).toBeInViewport({ ratio: 1 });
});

// Each section sends only its own fields, and the second save must name the
// first one's version.
test("each section saves alone and keeps the other's unsaved text", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await page.goto(`/projects/${id}`);
  const { form, edit } = messages.projects;
  const details = page.getByRole("region", { name: form.details.title });
  const contract = page.getByRole("region", { name: form.contract.title });
  const name = details.getByRole("textbox", { name: form.name });
  const notes = details.getByRole("textbox", { name: form.notes });
  const capacity = contract.getByRole("textbox", { name: form.capacity });
  const save = { name: edit.submit };
  await expect(page.getByRole("button", save)).toHaveCount(0);

  await name.fill("Bhadla Phase 3");
  await capacity.fill("75");
  await details.getByRole("button", save).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bhadla Phase 3",
  );
  await expect(details.getByRole("button", save)).toHaveCount(0);
  await expect(capacity).toHaveValue("75");
  // The unsaved capacity was not sent with the details.
  const other = await page.context().newPage();
  await other.goto(`/projects/${id}`);
  await expect(other.getByRole("textbox", { name: form.capacity })).toHaveValue(
    "50",
  );

  await notes.fill("Not saved yet.");
  await contract.getByRole("button", save).click();
  // The button changes its name during the save; this text stays until the end.
  await expect(contract.getByText(edit.unsaved)).toHaveCount(0);
  await expect(notes).toHaveValue("Not saved yet.");

  await page.reload();
  await expect(name).toHaveValue("Bhadla Phase 3");
  await expect(notes).toHaveValue("Land survey due in January.");
  await expect(capacity).toHaveValue("75");
});

test("a project is archived, restored, and archived again to delete it", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const path = `/projects/${ownProject()}`;
  const m = messages.projects;
  const button = (name: string) => page.getByRole("button", { name });
  const inDialog = (name: string) =>
    page.getByRole("dialog").getByRole("button", { name });
  // Every archived project of the mock API has the same name.
  const inList = page.locator(`a[href="${path}"]`).filter({ visible: true });

  await page.goto(path);
  await button(m.archiveProject).click();
  await inDialog(m.archiveProject).click();
  await expect(page).toHaveURL("/projects");
  await expect(page.getByText(m.archive.done, { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: m.states.archived }).click();
  await inList.click();

  await button(m.restoreProject).click();
  await expect(page.getByRole("textbox", { name: m.form.name })).toHaveValue(
    "Bhadla Phase 2",
  );

  await button(m.archiveProject).click();
  await inDialog(m.archiveProject).click();
  await expect(page).toHaveURL("/projects");
  await page.goto(path);
  await button(m.deleteProject).click();
  await inDialog(m.deleteProject).click();
  await expect(page).toHaveURL("/projects?state=archived");
  await expect(page.getByText(m.delete.done, { exact: true })).toBeVisible();
  await expect(inList).toHaveCount(0);
});

// The person is asked by a link and by Back alike, and nothing is lost until
// they agree.
test("a page with unsaved changes asks before the person leaves it", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const m = messages.projects;
  const { leave } = messages;
  await page.goto("/projects");
  await page
    .getByRole("link", { name: "Bhadla Phase 2" })
    .filter({ visible: true })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: m.form.name });
  await name.fill("Bhadla Phase 3");
  const address = page.url();
  const question = page.getByRole("dialog", { name: leave.title });
  const answer = (label: string) =>
    question.getByRole("button", { name: label }).click();

  await page
    .getByRole("navigation", { name: messages.nav.breadcrumb })
    .getByRole("link", { name: m.title })
    .filter({ visible: true })
    .click();
  await expect(question).toContainText(m.form.details.title);
  await answer(leave.stay);
  await expect(name).toHaveValue("Bhadla Phase 3");

  // Not page.goBack, which waits for a navigation that is stopped here.
  await page.evaluate(() => window.history.back());
  await expect(question).toBeVisible();
  expect(page.url()).toBe(address);
  await answer(leave.action);
  await expect(page).toHaveURL("/projects");

  await page.goForward();
  await expect(name).toHaveValue("Bhadla Phase 2");
});

// The whole of a change without a file: chosen on the site, made in a draft, and
// saved as the next revision.
test("an obstacle removed from the site can be brought back until it is saved", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const { site, edit } = messages.site;
  const id = ownProject();
  await discardDraft(id);
  await page.goto(`/projects/${id}/site`);
  // The contract's revision has 1 obstacle, the line TL.
  await page
    .getByRole("button", { name: site.obstacle.types["transmission-line"] })
    .click();
  await page.getByRole("button", { name: /^TL/ }).click();
  await page.getByRole("button", { name: site.remove }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(edit.title);
  await expect(page).toHaveTitle(pageTitle(edit.title));
  await expect(
    page.getByText(fill(edit.removedMessage, { name: "TL" })),
  ).toBeVisible();
  const save = page.getByRole("button", {
    name: edit.save,
  });
  const remove = page.getByRole("button", {
    name: fill(edit.removeOne, { name: "TL" }),
  });
  await expect(save).toBeEnabled();
  await expectAccessible(page);

  // It is brought back from the list of the removed.
  const group = (name: string) =>
    page.getByRole("button", { name: new RegExp(`^${name} \\d`) });
  await group(edit.removed).click();
  await page
    .getByRole("button", { name: fill(edit.bringBackOne, { name: "TL" }) })
    .click();
  await group(edit.groups.lines).click();
  await expect(remove).toBeVisible();
  await expect(save).toBeDisabled();

  // Or at once, from the message.
  await remove.click();
  // The bar has an Undo too.
  await page
    .getByRole("button", { name: messages.site.wizard.undo })
    .last()
    .click();
  await expect(remove).toBeVisible();
  await expect(save).toBeDisabled();

  await remove.click();
  await expect(save).toBeEnabled();
  // The second click of a double click saves nothing more, and does not lead
  // away from the site and its message.
  await save.dblclick();
  await expect(
    page.getByText(fill(edit.saved, { revision: 2 }), { exact: true }),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(`/projects/${id}/site`);
});

// With the keyboard: the map's cross places. An answer that is lost says
// nothing of what became of the tree: only the draft does.
test("a tree is on the site once the draft has it, also when an answer is lost", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await discardDraft(id);
  await startEdit(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { details, edit, shape } = messages.site;
  const { draw } = edit;
  const noun = draw.noun.tree;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const tree = (n: number) =>
    page.getByRole("button", { name: new RegExp(`^Tree ${String(n)}`) });
  const place = button(fill(draw.point.place, { noun }));
  await button(edit.add.start).press("Enter");
  await button(shape.type.tree).press("Enter");
  await expect(page.getByRole("application")).toBeFocused();
  await expect(
    page.getByText(fill(draw.point.nextAtCross, { noun })),
  ).toBeVisible();
  // Until the map is here there is nothing to place on.
  await place.waitFor();
  await expectAccessible(page);
  await page.keyboard.press("Enter");
  // It is added, and adding ends: its details are open.
  await expect(
    page.getByText(fill(draw.added, { name: "Tree 1" })),
  ).toBeVisible();
  await expect(page.getByLabel(details.name)).toHaveValue("Tree 1");
  await expect(place).toHaveCount(0);
  await expectAccessible(page);

  /** The next request to change something fails, before or after it did its work. */
  const lose = (done: boolean) =>
    page.route(
      "**/imports/*",
      async (route) => {
        if (done) await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
  await button(fill(draw.another, { noun })).press("Enter");
  for (const done of [false, true]) {
    await place.waitFor();
    await page.getByRole("application").focus();
    await page.keyboard.press("ArrowRight");
    await lose(done);
    await page.keyboard.press("Enter");
    await button(messages.notDone.stay).click();
    // Not added, it can be placed again.
    await expect(place).toHaveCount(done ? 0 : 1);
  }
  await page
    .getByRole("button", { name: new RegExp(`^${edit.groups.trees} \\d`) })
    .press("Enter");
  await expect(tree(2)).toBeVisible();
  await expect(tree(3)).toHaveCount(0);
  await expect(button(edit.save)).toBeEnabled();
});

test("saving waits for a tree on its way, and saves nothing when that one is lost", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await discardDraft(id);
  await startEdit(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { edit, shape } = messages.site;
  const { draw } = edit;
  const noun = draw.noun.tree;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const save = button(edit.save);
  const place = button(fill(draw.point.place, { noun }));
  await button(edit.add.start).press("Enter");
  await button(shape.type.tree).press("Enter");
  await place.waitFor();
  await page.keyboard.press("Enter");
  await button(fill(draw.another, { noun })).click();
  await expect(save).toBeEnabled();

  /** Places a tree and saves while its answer is held back, then lets it go on or be lost. */
  const saveBehindATree = async (lost: boolean) => {
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    await page.route(
      "**/imports/*",
      async (route) => {
        await held;
        await (lost ? route.abort() : route.continue());
      },
      { times: 1 },
    );
    await place.waitFor();
    await page.getByRole("application").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await save.click();
    letGo();
  };
  await saveBehindATree(true);
  await expect(
    page.getByRole("heading", { name: messages.notDone.unknown.title }),
  ).toBeVisible();
  await button(messages.notDone.stay).click();
  await expect(save).toBeEnabled();
  await expect(page).toHaveURL(/\/imports\//);

  await saveBehindATree(false);
  await expect(page).toHaveURL(`/projects/${id}/site`);
  await expect(
    page.getByText(edit.savedChanges.added.many.replace("#", "2"), {
      exact: true,
    }),
  ).toBeVisible();
});

test("an area is finished once the API can use it, and is not lost without a question", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await discardDraft(id);
  await startEdit(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { details, edit, shape } = messages.site;
  const { area, leave } = edit.draw;
  const button = (name: string) => page.getByRole("button", { name });
  const finish = button(area.finish);
  const place = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key);
    await page.keyboard.press("Enter");
  };
  await button(edit.add.start).press("Enter");
  await button(shape.type["water-body"]).press("Enter");
  await button(area.place).waitFor();
  await place();
  await place("ArrowRight");
  await expect(button(area.removeLast)).toBeVisible();
  await expect(finish).toHaveCount(0);
  await place("ArrowDown");
  await expect(finish).toBeEnabled();
  await place("ArrowLeft");
  await place("ArrowLeft");
  await expect(page.getByText(area.crossesItself)).toBeVisible();
  await expect(finish).toBeDisabled();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(finish).toBeEnabled();

  // A way out asks, and staying keeps the corners.
  const question = page.getByRole("dialog", { name: leave.title });
  for (const out of [edit.cancel, edit.back]) {
    await button(out).click();
    await question.getByRole("button", { name: leave.stay }).click();
    await expect(question).toBeHidden();
    await expect(finish).toBeEnabled();
  }
  // While a corner stands it is what can be undone.
  const undo = button(messages.site.wizard.undo);
  await expect(undo).toBeDisabled();

  // Without an answer the draft says whether it was added.
  const lost = (done: boolean) =>
    page.route(
      "**/imports/*",
      async (route) => {
        if (done) await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
  await lost(false);
  await finish.click();
  await button(messages.notDone.stay).click();
  await expect(finish).toBeEnabled();
  await finish.click();
  await expect(page.getByLabel(details.name)).toHaveValue("Pond 1");
  await expect(finish).toHaveCount(0);
  await expect(undo).toBeEnabled();
});

// Without an answer the draft says whether the obstacle has its new shape.
test("an obstacle added by hand keeps its shape until the draft has the new one", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await discardDraft(id);
  await startEdit(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { edit, shape } = messages.site;
  const { cancel, draw, redraw } = edit;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const place = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key);
    await page.keyboard.press("Enter");
  };
  /** The next request to change something gives no answer, before or after it did its work. */
  const lose = (done: boolean) =>
    page.route(
      "**/imports/*",
      async (route) => {
        if (done) await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
  await button(edit.add.start).press("Enter");
  await button(shape.type.tree).press("Enter");
  await button(fill(draw.point.place, { noun: draw.noun.tree })).waitFor();
  await place();

  await button(redraw.move).press("Enter");
  await expect(
    page.getByText(fill(redraw.point.nextAtCross, { name: "Tree 1" })),
  ).toBeVisible();
  await expectAccessible(page);
  for (const done of [false, true]) {
    await lose(done);
    await place("ArrowRight");
    await button(messages.notDone.stay).click();
    await expect(button(cancel)).toHaveCount(done ? 0 : 1);
    await page.getByRole("application").focus();
  }
  await expect(button(redraw.move)).toBeVisible();

  await button(edit.all).click();
  await button(edit.add.start).click();
  // Its name goes on with an example.
  await page
    .getByRole("button", { name: shape.type["water-body"] })
    .press("Enter");
  const finish = button(draw.area.finish);
  await place("ArrowRight");
  await place("ArrowRight");
  await place("ArrowDown");
  await finish.click();
  await button(redraw.again).press("Enter");
  await place("ArrowRight");
  await place("ArrowRight");
  await place("ArrowDown");
  await expect(finish).toBeEnabled();
  // A way out asks before the new shape is lost.
  await button(edit.all).click();
  await page
    .getByRole("dialog", { name: draw.leave.title })
    .getByRole("button", { name: draw.leave.stay })
    .click();
  await finish.click();
  await expect(button(redraw.again)).toBeVisible();
  await expect(finish).toHaveCount(0);
});

test("Edit site fits the width @layout", async ({ page }) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await discardDraft(id);
  await startEdit(id);
  await page.goto(`/projects/${id}/imports/${id.replace("prj_", "simp_")}`);
  const { edit } = messages.site;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(edit.title);
  await expect(page.getByRole("application")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: edit.save })).toBeInViewport({
    ratio: 1,
  });
  await expectNoSidewaysScroll(page);
});

test("the project says what an import made, until the site is at another revision", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const { confirmed } = messages.site;
  const project = "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w2a";
  await page.goto(`${project}?confirmed=1`);
  const said = page
    .getByRole("region", { name: messages.site.title })
    .getByText(confirmed.first.title);
  await expect(said).toBeVisible();
  // The contract's site is at revision 1, so this address is from an old visit.
  await page.goto(`${project}?confirmed=2`);
  await expect(
    page.getByRole("link", { name: messages.site.open }),
  ).toBeVisible();
  await expect(said).toHaveCount(0);
});

test("a removed site leaves with the import that the question names", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const { change, remove, add } = messages.site;
  await page.goto(`/projects/${ownProject()}`);
  await page.getByRole("button", { name: change.action }).click();
  // An import is in review, so the site cannot change in another way.
  await expect(page.getByRole("menuitem")).toHaveText([change.remove]);
  await page.getByRole("menuitem", { name: change.remove }).click();
  const question = page.getByRole("dialog");
  await expect(question).toContainText("Solapur.kmz");
  await question.getByRole("button", { name: change.remove }).click();
  await expect(page.getByText(remove.done, { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: add.title })).toBeVisible();
});

test("a removal asks again when a colleague started an import after the question", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const { change, remove, add } = messages.site;
  const id = ownProject();
  await discardDraft(id);
  await page.goto(`/projects/${id}/site`);
  await page
    .getByRole("button", { name: change.action })
    .filter({ visible: true })
    .click();
  await page.getByRole("menuitem", { name: change.remove }).click();
  const question = page.getByRole("dialog");
  const agree = question.getByRole("button", { name: change.remove });
  await expect(question).not.toContainText("Solapur.kmz");
  await startDraft(id);
  await agree.click();
  await expect(question.getByRole("alert")).toBeVisible();
  await expect(question).toContainText("Solapur.kmz");
  await agree.click();
  // The site's own page is gone with the site.
  await expect(page).toHaveURL(`/projects/${id}`);
  await expect(page.getByText(remove.done, { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: add.title })).toBeVisible();
});

// Next.js keeps the page of a project while the person is in the list, so it
// must take the project as it is when it shows again.
test("a project restored from the list is saved from its new version", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  const m = messages.projects;
  await page.goto(`/projects/${id}`);
  const name = page.getByRole("textbox", { name: m.form.name });
  await expect(name).toHaveValue("Bhadla Phase 2");
  await page
    .getByRole("navigation", { name: messages.nav.breadcrumb })
    .getByRole("link", { name: m.title })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL("/projects");

  await archive(id);
  await page.getByRole("tab", { name: m.states.archived }).click();
  await page
    .getByRole("row")
    .filter({ has: page.locator(`a[href="/projects/${id}"]`) })
    .getByRole("button")
    .click();
  await page.getByRole("menuitem", { name: m.restoreProject }).click();
  await expect(page).toHaveURL(`/projects/${id}`);

  await name.fill("Bhadla Phase 3");
  await page.getByRole("button", { name: m.edit.submit }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Bhadla Phase 3",
  );
});

test("a save after someone archived the project says so, and shows it as it is", async ({
  page,
}) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await page.goto(`/projects/${id}`);
  const m = messages.projects;
  await page.getByRole("textbox", { name: m.form.name }).fill("Bhadla 3");
  await archive(id);
  await page.getByRole("button", { name: m.edit.submit }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: m.refusals.archived.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: m.restoreProject }),
  ).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("an archived project fits the width @layout", async ({ page }) => {
  await signInAsTestUser(page);
  const id = ownProject();
  await archive(id);
  await page.goto(`/projects/${id}`);
  await expect(
    page.getByRole("button", { name: messages.projects.deleteProject }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("a mistyped project ID is not found", async ({ page }) => {
  await signInAsTestUser(page);
  await page.goto("/projects/prj_not-an-id");
  await expect(
    page.getByRole("heading", { name: messages.projects.edit.notFound }),
  ).toBeVisible();
});

// The screens whose layout changes with width: the project list (a record
// list on phones, a table from tablet up), the project form, the equipment
// list and item, whose tables become record lists on phones, and the 2 map
// pages: 3 columns, 2, or the map over a sheet.
for (const path of [
  "/projects",
  "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z",
  "/equipment/pv-modules",
  "/equipment/pv-modules/modl_01kc7v2m3n4p5q6r7s8t9v0w1z",
  "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/site",
  "/projects/prj_01kc7v2m3n4p5q6r7s8t9v0w1z/imports/simp_01kc7v2m3n4p5q6r7s8t9v0w1z",
]) {
  test(`${path} fits the width @layout`, async ({ page }) => {
    await signInAsTestUser(page);
    await page.goto(path);
    await expect(
      page
        .getByRole("link", { name: "Bhadla Phase 2" })
        .or(page.getByRole("textbox", { name: messages.projects.form.name }))
        .or(page.getByRole("link", { name: "144HC-585 M10 NTYP SL Bifacial" }))
        .or(
          page.getByRole("heading", { name: "144HC-585 M10 NTYP SL Bifacial" }),
        )
        .or(page.getByRole("heading", { name: messages.site.page.title }))
        .or(page.getByRole("heading", { name: messages.site.review.title }))
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
}
