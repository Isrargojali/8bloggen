// scripts/captureLogoHeaderScreenshots.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\50d35b8b-53a2-41bd-a74c-9f80a08dd2d3";
const SCREENSHOTS_DIR = path.join(ARTIFACTS_DIR, "screenshots");
const TEMP_PROFILE = "C:\\Users\\HP\\AppData\\Local\\Temp\\chrome_logo_profile";

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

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
      "--remote-debugging-port=9232",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  let listRes = null;
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    try {
      listRes = await fetch("http://127.0.0.1:9232/json");
      if (listRes.ok) break;
    } catch (e) {}
  }

  if (!listRes || !listRes.ok) {
    console.error("Could not connect to Chrome port 9232");
    try { chromeProc.kill(); } catch (e) {}
    return;
  }

  try {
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

    // Capture desktop header at 1280
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 600,
      deviceScaleFactor: 1,
      mobile: false
    });
    await send("Page.navigate", { url: "http://127.0.0.1:5000/" });

    for (let i = 0; i < 30; i++) {
      await sleep(200);
      const evalRes = await send("Runtime.evaluate", {
        expression: "Boolean(document.querySelector('header img') && document.querySelector('#hero-title'))"
      });
      if (evalRes?.result?.result?.value === true) break;
    }

    await sleep(800);

    const shot1 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SCREENSHOTS_DIR, "logo-landing-desktop.png"), Buffer.from(shot1.result.data, "base64"));
    console.log("Saved logo-landing-desktop.png");

    // Capture mobile header at 375
    await send("Emulation.setDeviceMetricsOverride", {
      width: 375,
      height: 667,
      deviceScaleFactor: 2,
      mobile: true
    });
    await sleep(500);

    const shot2 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SCREENSHOTS_DIR, "logo-landing-mobile.png"), Buffer.from(shot2.result.data, "base64"));
    console.log("Saved logo-landing-mobile.png");

    ws.close();
  } catch (err) {
    console.error("Error:", err);
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run();

