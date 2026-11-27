// scripts/captureRealScreenshots.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\50d35b8b-53a2-41bd-a74c-9f80a08dd2d3";
const SCREENSHOTS_DIR = path.join(ARTIFACTS_DIR, "screenshots");
const TEMP_PROFILE = "C:\\Users\\HP\\AppData\\Local\\Temp\\chrome_screen_profile_full";

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}
if (!fs.existsSync(TEMP_PROFILE)) {
  fs.mkdirSync(TEMP_PROFILE, { recursive: true });
}

const VIEWPORTS = [
  { width: 320, height: 800, name: "screenshot-320.png" },
  { width: 768, height: 1024, name: "screenshot-768.png" },
  { width: 1280, height: 900, name: "screenshot-1280.png" },
  { width: 1920, height: 1080, name: "screenshot-1920.png" }
];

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
      "--remote-debugging-port=9229",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  await sleep(1500);

  try {
    const listRes = await fetch("http://127.0.0.1:9229/json");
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

    for (const vp of VIEWPORTS) {
      console.log(`\nCapturing full page at ${vp.width}x${vp.height} -> ${vp.name}...`);
      await send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 768
      });

      await send("Page.navigate", { url: "http://127.0.0.1:5000/" });

      // Poll until #category-index and #hero-title exist
      for (let i = 0; i < 30; i++) {
        await sleep(200);
        const evalRes = await send("Runtime.evaluate", {
          expression: "Boolean(document.querySelector('#category-index') && document.querySelector('#hero-title'))"
        });
        if (evalRes?.result?.result?.value === true) {
          break;
        }
      }

      await sleep(1200);

      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true
      });

      if (shot?.result?.data) {
        const outPath = path.join(SCREENSHOTS_DIR, vp.name);
        fs.writeFileSync(outPath, Buffer.from(shot.result.data, "base64"));
        const sz = fs.statSync(outPath).size;
        console.log(`Saved full-page ${vp.name} (${sz} bytes)`);
      } else {
        console.error(`Failed to capture ${vp.name}`);
      }
    }

    ws.close();
  } catch (err) {
    console.error("Error:", err);
  } finally {
    chromeProc.kill();
    console.log("\nFinished full-page screenshot captures.");
  }
}

run();
