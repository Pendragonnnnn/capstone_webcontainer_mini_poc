# Compatibility results · 26 December 2026

**Decision: continue the BrowserPod pilot.** Windows SEB 3.10.3 passed the baseline, both verification methods and the restricted local workload. Verify macOS and the intended AEGIS workload before migrating.

## Matrix

Each dash means untested or unrecorded. A blank platform version must be filled in from that test device. Engine names in untested rows are intended targets. PASS requires all required operations in the stated workload. PARTIAL means boot succeeded with incomplete functionality. FAIL means boot or essential operations failed. NOT TESTED means no physical run in that environment.

| Environment / profile | OS build | SEB | Engine | Verification | Capabilities | Boot | Code | Files | HTTP | Preview | Errors / limits | Overall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Google Chrome A | Windows NT 10.0.26300 x64 | — | Headless Chrome 159.0.8154.113 | None | All listed probes positive¹ | Yes | Yes | Yes | Yes | Snapshot + click + update | Portal untested | PASS for local workload |
| Safari A | — | — | Safari 27+ target | None | — | — | — | — | — | — | Mac unavailable | NOT TESTED |
| SEB Windows A | Windows NT 10.0.26300 x64 | 3.10.1 | Chromium 139.0.7258.139 | Baseline | Missing toResizableBuffer | Timeout 90013 ms | — | — | — | — | SDK and worker TypeErrors | FAIL |
| SEB Windows A retest | Windows NT 10.0.26300 x64 | 3.10.3.960 | Chromium 152.0.7977.140 | None | All reported supported | Yes | Yes | Yes | Yes | Local snapshot | User-reported, timings unavailable | PASS |
| SEB Windows B | Windows NT 10.0.26300 x64 | 3.10.3.960 | Chromium 152.0.7977.140 | BEK + CK headers accepted | All reported supported | Yes | Yes | Yes | Yes | Local snapshot | User-reported, timings unavailable | PASS |
| SEB Windows C | Windows NT 10.0.26300 x64 | 3.10.3.960 | Chromium 152.0.7977.140 | JS BEK + CK accepted | All reported supported | Yes | Yes | Yes | Yes | Local snapshot | User-reported, timings unavailable | PASS |
| SEB Mac A | — | — | WKWebView | None | — | — | — | — | — | — | Mac unavailable | NOT TESTED |
| SEB Mac C | — | — | WKWebView | JS pending | — | — | — | — | — | — | Mac unavailable | NOT TESTED |
| SEB Mac B policy 2 | — | — | Check first page | Headers pending | — | — | — | — | — | — | Classic possible | NOT TESTED |
| SEB Mac B policy 3 | — | — | WKWebView target | Headers pending | — | — | — | — | — | — | Missing headers expected | NOT TESTED |
| SEB Mac classic A | — | — | Classic WebView | None | — | — | — | — | — | — | Runtime risk | NOT TESTED |
| SEB Mac classic B | — | — | Classic WebView | Headers pending | — | — | — | — | — | — | Runtime risk | NOT TESTED |
| SEB Windows D | Windows NT 10.0.26300 x64 | 3.10.3.960 | Chromium 152.0.7977.140 | JS BEK + CK accepted | All reported supported | Yes | Yes | Yes | Yes | Local snapshot | Navigation and content blocks observed, timings unavailable | PASS for restricted local workload |
| SEB Mac D | — | — | Record selected view | JS pending | — | — | — | — | — | — | Repeat with content filter | NOT TESTED |

¹ [Captured final report](chrome-baseline.json). Secure loopback, isolation, COOP/COEP, Wasm, atomics module, SIMD module, SharedArrayBuffer, Atomics.waitAsync, worker messaging, service worker registration, IndexedDB, OPFS directory, local/session storage, sandboxed frame and dynamic SDK import all succeeded. WebSocket was presence-only. No production CSP, network lockdown, Edge key, live Portal, Flutter compiler, HMR or offline trial. The version came from the installed Chrome binary. Its reduced UA reported HeadlessChrome/159.0.0.0.

## Observations

The user reported all dashboard checks supported after upgrading Windows SEB. The 10h01m28s runtime log confirms build 3.10.3.960 and AEGIS-Windows-Baseline.seb. Its settings disable header verification and both URL filters. The browser log shows BrowserPod 5.0.0 twice, consistent with restart, and no recurrence of the earlier toResizableBuffer exception. Individual outcomes rely on the user's report. No Edge Portal was reported. Version 3.10.2 remains untested.

Final single Chrome run, milliseconds. These are observations on this host with a temporary browser profile, not latency guarantees.

| Operation | ms | Evidence |
|---|---:|---|
| SDK import | 378 | Runtime 5.0.0 loaded |
| Initialize | 2627 | Pod and custom terminal |
| Hello World | 6318 | Exact greeting captured |
| Virtual files | 43 | Wrote and read identical text |
| Multiple files | 417 | Required value.cjs and printed result=42 |
| Dependency | 22345 | npm installed is-number 7.0.0 and returned true |
| Server | 988 | Guest GET on port 3000 |
| Preview | 449 | Version 1 script acknowledged click |
| Output | 415 | OUT_42 and ERR_42 in merged terminal |
| Update | 445 | Version 2 served and acknowledged after explicit refresh |
| Restart | 1761 | Navigation, second baseline check, fresh boot and Node execution |

Initial terminal decoding threw a TypeError on resizable shared buffers. Copying terminal chunks fixed it. Default fetch produced network errors during npm install. BrowserPod.opinionatedFetch succeeded in two subsequent trials. The final run contacted rt.browserpod.io and registry.npmjs.org in addition to loopback. The install alone exceeded the report's 15-second code-run target. Pre-stage dependencies and measure cold and warm runs separately.

## Verification

| Test | HTTP | JS |
|---|---|---|
| Correct synthetic pair | 200 | 200 |
| Wrong BEK, wrong CK, missing evidence, other URL | 403 each | 403 each |
| Reuse consumed path | 404 | 404 |
| Normal headless Chrome, no native evidence | Blocked, Missing bek | Blocked, Missing bek |
| Manual Chrome control | Blocked in 12 ms, Missing bek. Initialization skipped. | User reported failure, exact error unavailable |
| Valid native SEB followed by boot | PASS including verification after restart | PASS including verification after restart |

Test C used the JS server and the baseline profile with header sending disabled. The 10h20m27s runtime log confirms SEB 3.10.3.960 and the profile. Two BrowserPod banners appear in the browser log. The user reported all dashboard tests supported. The logs alone do not record each test result.

Synthetic tests used temporary random values. The user ran the Windows baseline repeatedly. Their screenshot shows Baseline (3 ms), then Initialize timing out at 90013 ms. The 09h37m17s Browser.log records a TypeError in browserpod.js and worker code at 09:49:29 because toResizableBuffer is missing. This occurred before application execution with verification disabled.

Test B used the headers server and AEGIS-Windows-Headers.seb. The 10h10m48s runtime log confirms the profile and Windows SEB 3.10.3.960. The browser log shows two BrowserPod banners. The user reported every row supported, including restart. The profiles differ only in sendBrowserExamKey. Test C can reuse the baseline file with its own expected key pair and MODE=js.

## Restricted Windows run

The user reported all dashboard rows supported. Their screenshot shows JS mode, Chromium 152, SEB 3.10.3 and a Page Blocked dialog. The 10h28m10s runtime log identifies AEGIS-Windows-Restricted.seb. The client initialized five rules, blocked an XHR at 10:28:38 and blocked a main-frame link click at 10:28:48. The destination of the click is absent from the dialog and log. The browser reported a CORS error for https://registry.npmjs.org/npm at the time of the XHR block. The is-number dependency check still passed according to the user.

The profile enabled both navigation and embedded content filtering. It allowed selected loopback lab routes, the BrowserPod 5.0.0 CDN path, is-number registry paths, local blob URLs and blank/srcdoc frames. It kept quitting available for the test. These observations cover specific requests. They establish neither full network containment nor a live Edge Portal, HMR or Flutter preview.

## Test E · Multi-file frontend

| Environment | Verification | Result |
|---|---|---|
| Windows headless Chrome, BrowserPod 5 | Baseline | PASS for ticket app and pricing update |
| Windows headless Chrome, JS gate with synthetic server keys | HTTP 403, missing BEK | PASS for rejection before boot |
| Windows SEB 3.10.3, restricted Test D profile | JS verified in 5 ms | PASS after preview fix. BrowserPod initialized in 1582 ms. |

The original scripted interaction check could succeed with zero-size buttons. Chrome reproduced this when reusing the hidden diagnostic iframe. The updated calculator uses a dedicated sandbox and checks both button centers with elementFromPoint. On Chrome both buttons measured 40 × 40 CSS pixels. Mouse clicks on +, Edit pricing.js, − and Edit pricing.js produced four tickets at $48 after the first edit and three at $54 after the second.

The Windows retest at 14:58:09 used SEB 3.10.3.960 with AEGIS-Windows-Restricted.seb. The client log confirms five active filter rules. The user confirmed the calculator worked and the screenshot shows both buttons and Calculator ready. Editing pricing.js preserved the document and four tickets while the price changed from $18 to $12, yielding $48. The subsequent decrement showed three tickets for $36.

On Chrome the pod initialized in 2460 ms. Writing seven files took 135 ms, installing and verifying is-number 7.0.0 took 23560 ms, npm run dev took 6550 ms and the first guest HTTP render took 504 ms. The first increment displayed two tickets for $24. Editing pricing.js changed the total to $36 in 437 ms with the same document identifier and quantity. A further increment yielded $54. Triggering the edit button again preserved three tickets and displayed $36. These are single-run measurements.

The guest HTTP polling bridge updates one pricing script in the running sandbox. This does not establish framework HMR, general network isolation or the performance of a full course project. The prior SEB D pass applies to the baseline workload only.

## Deployment decision

Run [A through D](README.md) on macOS, starting with Safari 27+ and WKWebView. Require an authenticated boot, interactive preview of the intended workload, denied navigation and denied unapproved network requests on each OS. JS verification is the preferred common path. If modern WebKit cannot boot or the institution cannot enforce egress while using it, evaluate an isolated server execution option before committing.

