// scripts/verifyLandingFeatured.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\50d35b8b-53a2-41bd-a74c-9f80a08dd2d3";
const SCREENSHOTS_DIR = path.join(ARTIFACTS_DIR, "screenshots");
const TEMP_PROFILE = "C:\\Users\\HP\\AppData\\Local\\Temp\\chrome_screen_profile_images";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  const chromeProc = spawn(
    CHROME_PATH,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-extensions",
      `--user-data-dir=${TEMP_PROFILE}`,
      "--remote-debugging-port=9231",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  await sleep(1500);

  try {
    const listRes = await fetch("http://127.0.0.1:9231/json");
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
      height: 1200,
      deviceScaleFactor: 1,
      mobile: false
    });

    await send("Page.navigate", { url: "http://127.0.0.1:5173/" });
    await sleep(2000);

    // Scroll down to featured section
    await send("Runtime.evaluate", {
      expression: `
        const el = document.querySelector('#catalog-index') || document.querySelector('article');
        if (el) el.scrollIntoView({ block: 'start' });
      `
    });

    await sleep(1000);

    const shot = await send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false
    });

    if (shot?.result?.data) {
      const outPath = path.join(SCREENSHOTS_DIR, "landing-featured-scrolled.png");
      fs.writeFileSync(outPath, Buffer.from(shot.result.data, "base64"));
      console.log(`Captured landing-featured-scrolled.png (${fs.statSync(outPath).size} bytes)`);
    }

    ws.close();
  } catch (err) {
    console.error("Error:", err);
  } finally {
    chromeProc.kill();
  }
}

run();

