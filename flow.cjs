const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(12000);
    p.on("pageerror", console.error);
    await p.goto("http://localhost:5173");
    await p.waitForTimeout(1700);
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    await click("Sign up");
    await click("Try local preview");
    await p.getByLabel("Name").fill("Test");
    await click("Continue");
    const date = p.getByLabel("Birthday");
    await date.fill("2015-01-01");
    await click("Continue");
    await p.getByRole("alert").waitFor();
    await date.fill("1991-01-01");
    await click("Continue");
    await p.locator("select").first().selectOption("Woman");
    await click("Continue");
    await p.getByLabel("City").fill("London");
    await click("Continue");
    await click("Continue");
    await click("Art");
    await click("Save profile");
    await click("Widen search radius");
    await click("Apply filters");
    await click("Profile");
    await click("Log out");
    await click("Log in");
    await click("Try local preview");
    await p.getByText("No one nearby yet").waitFor();
    console.log("preview passed");
  } finally {
    await b.close();
  }
})();
