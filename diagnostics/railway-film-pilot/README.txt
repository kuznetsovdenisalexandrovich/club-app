Owner-directed isolated delivery test, 05 December 2026.
Not linked/imported by the application. No SDK, identity, bot, business APIs,
telemetry delivery, global routing hook, automatic reload or playlist renewal.
Uses unchanged shared film-player.js and bundled HLS.js. One storage source,
existing auto/360 controls and existing bounded player recovery only.
Neutral PUBLIC film only. No private subscriber recordings or session credentials.
Fixture expires 06 December 2026 19:47:01 Moscow; each explicit test at most120s.
Local report is copied only on request. Position saved in a separate sessionStorage
key. Does not read/write application progress, consents, membership or settings.
IP/normal connection metadata still reaches foreign storage; this test is not
a legal clearance or a production rollout for Russian citizens.

Disable future starts: change fixture.json enabled to false, publish ONLY that
file. Already issued object URLs last until their expiry, and an active test
has at most120s; there is no remote polling/instant global cancellation claim.
Full removal: revert the isolated pilot commit; no main application rollback,
server restart, database operation or configuration change is needed.

Acceptance: isolated Chrome native and HLS.js, start700s, paused360 change,
resume, seek900s, auto, stop and page reload position; disabled/expired/config503
issue zero media requests; media503 terminates with existing bounded recovery.
All RF/API/bot destinations blocked in these tests. No POST, account auth,
cookies or Referer observed in the tested S3 requests. Physical phones/Ukraine
not covered. First uninstrumented HLS run timed out; instrumented rerun passed
without player changes. Do not claim every network/device case is resolved.
