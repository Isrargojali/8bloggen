// scripts/captureContactScreenshots.js
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\50d35b8b-53a2-41bd-a74c-9f80a08dd2d3";
const SCREENSHOTS_DIR = path.join(ARTIFACTS_DIR, "screenshots");
const TEMP_PROFILE = "C:\\Users\\HP\\AppData\\Local\\Temp\\chrome_contact_profile";

if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

const VIEWPORTS = [
  { width: 320, height: 900, name: "contact-320.png" },
  { width: 768, height: 1024, name: "contact-768.png" },
  { width: 1280, height: 950, name: "contact-1280.png" },
  { width: 1920, height: 1080, name: "contact-1920.png" }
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
      "--remote-debugging-port=9235",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  let listRes = null;
  for (let i = 0; i < 20; i++) {
    await sleep(400);
    try {
      listRes = await fetch("http://127.0.0.1:9235/json");
      if (listRes.ok) break;
    } catch (e) {}
  }

  if (!listRes || !listRes.ok) {
    console.error("Could not connect to Chrome port 9235");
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

    for (const vp of VIEWPORTS) {
      console.log(`\nCapturing Contact page at ${vp.width}x${vp.height} -> ${vp.name}...`);
      await send("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: vp.width <= 768
      });

      await send("Page.navigate", { url: "http://127.0.0.1:5000/contact" });

      for (let i = 0; i < 30; i++) {
        await sleep(200);
        const evalRes = await send("Runtime.evaluate", {
          expression: "Boolean(document.querySelector('#contact-name') && document.querySelector('#contact-message'))"
        });
        if (evalRes?.result?.result?.value === true) break;
      }

      await sleep(800);

      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true
      });

      const outPath = path.join(SCREENSHOTS_DIR, vp.name);
      fs.writeFileSync(outPath, Buffer.from(shot.result.data, "base64"));
      const stat = fs.statSync(outPath);
      console.log(`Saved: ${outPath} (${stat.size} bytes)`);
    }

    ws.close();
  } catch (err) {
    console.error("Screenshot capture error:", err);
  } finally {
    try { chromeProc.kill(); } catch (e) {}
  }
}

run();

