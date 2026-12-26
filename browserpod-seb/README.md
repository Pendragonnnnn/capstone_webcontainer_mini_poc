# AEGIS BrowserPod × SEB lab

Standalone Node 22+ application. Tested with Node 24.13. No npm install or Moodle setup. Read [findings](RESEARCH.md) and [observed results](RESULTS.md).

## Run a local baseline

From the repository root in PowerShell or a Mac terminal run

```sh
cd browserpod-seb
node --test verification.test.mjs
node server.mjs
```

The tests need port 8787 free. Open **http://127.0.0.1:8787/** on the same machine. Use this exact host. Loopback is a potentially trustworthy origin. For network testing use trusted HTTPS below. Internet access is needed for the pinned SDK, runtime assets and npm.

1. Select **Baseline diagnostics** from Workload. Wait for Ready. Check secure context, isolation and user agent. Start within five minutes or click New run for a fresh challenge.
2. Leave Edge blank. Click Run tests. A successful verification allows the SDK import. Each runtime operation has a 90 s limit. Errors show below each test. A hung renderer requires a manual record of the last visible step.
3. The guest HTTP server serves a self-contained document. A guest Node client fetches it and the host puts it in a script-only sandbox using srcdoc. A scripted button click sends an acknowledgement from that frame. The test rewrites the file and checks version 2. This tests snapshots. It does not exercise live routing, asset graphs, WebSocket HMR or Flutter.
4. The page navigates once to discard the document, rechecks verification and boots a fresh keyless pod. BrowserPod 5 exposes no public stop method. Session storage carries the first results across navigation. This cannot prove process reclamation. Wait for Complete. Open Run report for JSON. Record OS build, SEB build, engine policy, restrictions and errors in [RESULTS.md](RESULTS.md). Use a supervised written record if lockdown prevents copying. Never enable clipboard or downloads just to export results.
5. For the separate live preview trial use a new run and enter a disposable, origin-restricted [Edge key](https://console.browserpod.io) in the optional field. Use only synthetic content. A Portal publishes a reachable URL. The field is for a browser-visible Edge credential only. Keep SEB keys on the server. This trial waits for port 3000 and frames the public HTTPS URL. A Portal failure can coexist with a successful guest GET. Restart remains keyless.

Stop the server with Ctrl+C between configurations. Restart it after file edits. The start URL must always be the root, never a previous /run/ URL.

## Test E · Multi-file frontend in restricted Windows SEB

Use the same saved AEGIS-Windows-Restricted.seb file and its expected pair from Test D. Restart the lab server from browserpod-seb so it picks up the new assets. In the same PowerShell session, if the restricted keys are still set, use

```powershell
$env:MODE = 'js'
node server.mjs
```

If starting a fresh shell, first set both server keys using the prompts in the next section. Leave ORIGIN and BIND unset for local loopback. Verify the terminal shows http://127.0.0.1:8787/ js. The server bundles the example files into the existing app.js route. Keep the five rules from the Windows D profile.

1. Launch the restricted profile, keep **Frontend · live ticket calculator** selected, and click **Run calculator test**. Wait for Calculator ready before using the preview controls. Check each row, including verification.
2. Expect three tickets at $18 each for $54. Click **+** for four tickets at $72. Select **Edit pricing.js**. Expect four tickets at $12 each for $48. Confirm **−** then gives three tickets at $36.
3. Record every failed row, the timing of npm install and Hot price update, and the manual totals. The JSON report covers the automatic checks. Exit through the supervised quit option. Use **New run** for a fresh pod.

The seven-file [ticket project](ticket-app/) runs npm install and npm run dev inside BrowserPod. Its Node server assembles HTML, CSS, JavaScript and the installed is-number dependency. A guest HTTP client polls pricing.js every 500 ms and passes changes through the custom terminal to the script-only sandbox. The lab replaces just the pricing code and checks document identity, quantity and rendered totals. This is a custom hot update for one file. Vite WebSocket HMR, arbitrary project graphs, public Portals and Flutter remain separate tests.

## HTTPS and keys

For each Mac and Windows test use the same externally visible origin in SEB and ORIGIN. Provide a certificate chain trusted by the device and matching its DNS name. Set BIND to the server's LAN interface if needed. Restrict network access to the test devices. Example PowerShell settings, replacing sample paths and address

```powershell
$env:ORIGIN = 'https://lab.example.edu:8787'
$env:BIND = '192.168.1.10'
$env:TLS_CERT = 'C:\lab\fullchain.pem'
$env:TLS_KEY = 'C:\lab\private.pem'
$env:MODE = 'js'
$env:SEB_BEK = Read-Host 'Test BEK' -MaskInput
$env:SEB_CK = Read-Host 'Test CK' -MaskInput
node server.mjs
```

Use PowerShell 7. On macOS zsh use these equivalents if hosting there

```sh
export ORIGIN=https://lab.example.edu:8787 BIND=192.168.1.10
export TLS_CERT=/private/lab/fullchain.pem TLS_KEY=/private/lab/private.pem
export MODE=js
read -rs 'SEB_BEK?Test BEK '
read -rs 'SEB_CK?Test CK '
export SEB_BEK SEB_CK
node server.mjs
```

For local loopback omit the four HTTPS/network settings. Close the test shell after use. Keep certificates, keys and .seb files outside the repo. For every verification run, save the final exam configuration first, reopen it in the target version's SEB configuration tool and copy its Browser Exam Key and Config Key from Exam. Use both 64-character hex values. Recollect after edits and per platform/build. The server accepts one pair per run. Configure the server independently of the client. Never derive expectations from a submitted request.

## SEB profiles

Use a dedicated test machine with a documented supervisor exit procedure. In Windows SEB Configuration Tool or macOS SEB Preferences, create separate settings files for starting an exam. Set General → Start URL to the exact root above. Keep JavaScript on for the dashboard and verification API. Preserve kiosk mode, process monitoring, application restrictions and certificate checks. Protect preferences and quitting with supervisor passwords. Save each profile separately. Open it in SEB, run the same procedure, exit under supervision and repeat. Record the web engine independently of the kiosk mode.

| File | Server MODE | Changes and purpose |
|---|---|---|
| A.seb | none | Uncheck Exam → Use Browser & Config Keys (send in HTTP header). On Mac use Browser → Select Browser Engine Policy → Prefer Modern (browserWindowWebView=3). Leave URL and content filtering off only for this controlled baseline and B/C to isolate engine and transport effects. This permits external requests and is unsuitable for exams. |
| B.seb | headers | Enable sendBrowserExamKey to test both HTTP headers. On Mac use Prefer Modern in New Tab + Different Host (2) for a classic first page. Also repeat with Prefer Modern (3) to record missing headers if WKWebView is selected. On Windows keep the default CEF engine. |
| C.seb | js | Disable sendBrowserExamKey to isolate JS evidence. Choose Prefer Modern (3) on Mac. Keep URLFilterEnableContentFilter false. The API is supplied by supporting clients. No injected bridge is needed. |
| D.seb | js | Start with C. Enable URLFilterEnable, deny unlisted navigation, block popups, external app links, downloads, clipboard exchange, developer tools and switching apps. Keep only the lab origin navigable. Check the external credit link is blocked. Verify allowed and denied requests with network logs. |

For a classic control choose the classic engine explicitly where available, run A then B. If C fails on a given Mac, record that outcome before altering any setting. SEB 3.x content filtering can force classic even under policy 3. Test a separate D variant with content filtering on and record the resulting engine. Where modern SEB only filters navigation, enforce equivalent egress restrictions with a managed network proxy or firewall. Without that control, label the run navigation-only. Never count a run with unverified egress as a lockdown pass.

For D allow the lab root, /run/* and local assets. For subresources start with HTTPS rt.browserpod.io/5.0.0/* and the exact registry.npmjs.org package metadata and tarball paths for is-number 7.0.0. Inspect denied paths before adding individual exceptions. A URL rule that also allows top-level browsing to those hosts expands access. Prefer a controlled package mirror or pre-staged dependencies for real exams. Verify a benign unlisted host is blocked at the network layer too. Keep Edge off unless the exact gateway, destination policy and Portal exposure have separately been approved. Broad wildcard access to arbitrary preview servers would defeat the allowlist.

## Verification controls

- For B and C use the matching pair, expect Verified and a subsequent initialization attempt. Repeat after changing only one expected key to a different 64-digit test value. Repeat for the other key. Both should fail before import.
- Open B's server with profile A to test missing headers. Open both protected modes in normal Chrome to check missing evidence. Reopen the root for each attempt. A changed configuration may change both keys.
- The automated tests exercise the real POST routes with synthetic keys, wrong evidence, missing values, URL mismatch and replay. They exercise server logic only. A successful native SEB run is needed to establish end-to-end verification.
- This is a diagnostic UI. Static assets are public and a user controls their own JS. Protect actual exam resources and submissions independently on the server. See [architecture](RESEARCH.md).

