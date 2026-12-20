// Print a page of the room to a PDF with the Chrome (or Chromium, Edge, Brave) already on this
// computer, so the room still needs nothing installed. Used for right-to-left reports, which the
// browser lays out correctly and the room's PDF library cannot. CHROME_PATH overrides the search.

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PLACES = {
  darwin: [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  ],
  win32: [
    path.join(process.env.PROGRAMFILES || "C:\\Program Files", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
    path.join(process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)", "Microsoft\\Edge\\Application\\msedge.exe"),
  ],
};
const NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"];

export function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  for (const p of PLACES[process.platform] || []) if (p && fs.existsSync(p)) return p;
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    for (const n of NAMES) { const p = path.join(dir, n); if (fs.existsSync(p)) return p; }
  }
  return null;
}

/** Load url in a headless browser and return the printed PDF. Rejects with code NO_CHROME when there is no browser. */
export function printToPdf(url) {
  const chrome = findChrome();
  if (!chrome) return Promise.reject(Object.assign(new Error("No Chrome, Chromium or Edge found on this computer."), { code: "NO_CHROME" }));
  // a throwaway profile, so the headless browser never touches the one you browse with
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "roast-room-pdf-"));
  const out = path.join(dir, "report.pdf");
  const args = [
    "--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars",
    `--user-data-dir=${path.join(dir, "profile")}`,
    "--no-pdf-header-footer", "--print-to-pdf-no-header",
    "--virtual-time-budget=8000", // fonts and the logo finish loading before it prints
    `--print-to-pdf=${out}`, url,
  ];
  return new Promise((resolve, reject) => {
    execFile(chrome, args, { timeout: 90000 }, (err) => {
      try {
        if (fs.existsSync(out) && fs.statSync(out).size > 0) resolve(fs.readFileSync(out));
        else reject(err || new Error("The browser did not make a PDF."));
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });
}
