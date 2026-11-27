// scripts/verifyArticleImages.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\50d35b8b-53a2-41bd-a74c-9f80a08dd2d3";
const SCREENSHOTS_DIR = path.join(ARTIFACTS_DIR, "screenshots");
const TEMP_PROFILE = "C:\\Users\\HP\\AppData\\Local\\Temp\\chrome_screen_profile_images";

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}
if (!fs.existsSync(TEMP_PROFILE)) {
  fs.mkdirSync(TEMP_PROFILE, { recursive: true });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

const PAGES_TO_VERIFY = [
  {
    url: "http://127.0.0.1:5173/",
    name: "landing-image-verified.png",
    label: "Landing Page Featured Visual"
  },
  {
    url: "http://127.0.0.1:5173/category/culture-traditions",
    name: "category-culture-image-verified.png",
    label: "Category Archive Culture Card"
  },
  {
    url: "http://127.0.0.1:5173/articles/shandur-polo-festival",
    name: "reader-shandur-image-verified.png",
    label: "Article Reader Shandur Polo Festival"
  }
];

async function run() {
  const chromeProc = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-extensions",
      `--user-data-dir=${TEMP_PROFILE}`,
      "--remote-debugging-port=9230",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  await sleep(1500);

  try {
    const listRes = await fetch("http://127.0.0.1:9230/json");
    const targets = await listRes.json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);

    let id = 1;
    const callbacks = new Map();

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.id && callbacks.has(data.id)) {
        callbacks.get(data.id)(data);
        callbacks.delete(data.id);
      }
    };

    await new Promise((resolve) => (ws.onopen = resolve));

    function send(method, params = {}) {
      return new Promise((resolve) => {
        const msgId = id++;
        callbacks.set(msgId, resolve);
        ws.send(JSON.stringify({ id: msgId, method, params }));
      });
    }

    await send("Page.enable");
    await send("Runtime.enable");

    await send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false
    });

    for (const page of PAGES_TO_VERIFY) {
      console.log(`\n========================================`);
      console.log(`Testing: ${page.label} (${page.url})`);
      console.log(`========================================`);

      await send("Page.navigate", { url: page.url });

      // Wait for content to render and images to load
      await sleep(2500);

      // Inspect images on the page
      const evalRes = await send("Runtime.evaluate", {
        expression: `
          (() => {
            const imgs = Array.from(document.querySelectorAll('img'));
            return imgs.map(img => ({
              src: img.src,
              alt: img.alt,
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              complete: img.complete,
              clientWidth: img.clientWidth,
              clientHeight: img.clientHeight
            }));
          })()
        `,
        returnByValue: true
      });

      console.log("Images found on page:", JSON.stringify(evalRes?.result?.result?.value, null, 2));

      // Capture screenshot
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: false
      });

      if (shot?.result?.data) {
        const outPath = path.join(SCREENSHOTS_DIR, page.name);
        fs.writeFileSync(outPath, Buffer.from(shot.result.data, "base64"));
        const sz = fs.statSync(outPath).size;
        console.log(`Captured ${page.name}: ${sz} bytes`);
      }
    }

    ws.close();
  } catch (err) {
    console.error("Verification error:", err);
  } finally {
    chromeProc.kill();
    console.log("\nFinished image verification.");
  }
}

run();

