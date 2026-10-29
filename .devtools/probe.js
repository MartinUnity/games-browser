const { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto("data:text/html,<h1 id=t>hello</h1>");
  console.log("title:", await p.evaluate(() => document.getElementById("t").textContent));
  console.log("ua:", await p.evaluate(() => navigator.userAgent));
  await b.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
