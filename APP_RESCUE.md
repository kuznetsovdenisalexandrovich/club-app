# Аварийный режим — обязательный контракт

Первый inline-скрипт `APP_RESCUE_V1` в index.html намеренно не зависит от SDK,
основного приложения, CSS или внешнего JS. Не перемещать его после зависимостей.

Полный контракт, ограничения, права доступа, расширение для новых лид-магнитов
и диагностика: [club-bot / APP_RESCUE.md](https://github.com/kuznetsovdenisalexandrovich/club-bot/blob/main/APP_RESCUE.md).

При добавлении нового входного материала:
- сохраняйте точный target через `ClubAppRescue.target(target)`;
- при окончательном отказе вызывайте `ClubAppRescue.fail('content_error')`;
- проверьте серверный адаптер и готовность копии у конкретного бота;
- не подтверждайте готовность пустого блока или только успешного HTTP-запроса;
- проверьте `node --test tests/app_rescue.cjs` и соответствующий бот-тест.

Игры пока передаются ссылкой на их точный вход, без обещания игры внутри переписки.
Для исполнения игры в боте нужен отдельный адаптер, а не подмена фильмом.

Исправление 12.11: film_<source> и namedfilm_vN относятся к одному фильму и одной суточной выдаче. Видимый экран разрешения боту писать и подтверждённый кадр видео завершают стартовый watchdog. В тайм-ауте записываются этапы загрузки; отсутствие ready само по себе не доказывает пустой экран. Сбой отдельного материала не называется падением всего приложения.

Оплата: сервер `_checkout_issue` повторяет только do=link один раз после сетевого
тайм-аута или HTTP 502/503/504; тот же checkout и перепроверка статуса/доступа.
Не добавлять повтор списания или изменение тарифа. После окончательного отказа
обычная и промо-оплата показывают `accessLinksErrorHtml` с личкой Denis и текстом
«Привет, не получается оплатить(». Telegram поддерживает draft text; в ВК текст
показывается рядом и копируется отдельной кнопкой.

Стабилизация v586: поздний полезный старт снимает аварийную панель и polling. После content_error снять её может только подтверждённое содержимое, а не обновление профиля. Рабочие встроенные настройки допустимы при недоступности overrides. Ошибка источника с доступным Boomstream записывается в диагностику, но не объявляет окончательный отказ материала. Фактический time/progress запасного плеера подтверждает восстановление.

Стабилизация v587: при целевом входе boot загружает профиль/настройки и целевой маршрут; полный портал — при его открытии. Обычный старт портала сохраняет прежние блоки. News, urgent, support и tester рисуются независимо, старые поколения ответа не перерисовывают новый запрос. Общие in-flight проверки readiness не кэшируют завершённые значения репликации. apiRequest сохраняет deadline до конца JSON. Проверки: startup_chain.cjs + payment_chain.cjs + app_rescue.cjs; два одинаковых транспорта должны оставаться синхронными.

Стабилизация v591: после остановки уже начавшегося native-видео последний загружающийся источник получает до 20 с, включая загрузку metadata/переход к сохранённой позиции. После отказа обоих auto-источников выполняется один ограниченный проход по доступным lowUrl в 360p (8 с на первый, до 20 с на последний native loading). Только затем film_unavailable запускает общую аварийную выдачу. Пока качество остаётся 360, автоматический проход не повторяется; ручные переключения доступны. Восстановление подтверждает продвижение видео, не loadedmetadata/playing. Причину первого сетевого зависания это не устанавливает. Проверки: tests/film_player.cjs, tests/app_rescue.cjs, tests/player_diagnostics.cjs.

Диагностика v592 / backend v651 / bot v168: этапы запуска с временами и ограниченными промежуточными status; старый seq не стирает данные, поздний ready не повторяет доставку. Плеер различает хранилище и API, сохраняет буфер/перемотку и после окончательного отказа выполняет ограниченное сравнение direct/proxy. Контракт и ограничения: [VIDEO_DIAGNOSTICS.md](VIDEO_DIAGNOSTICS.md).

Записи встреч: `meeting_<event_id>` — закрытый материал. Адаптер бота link-only, без обещания копии видео. Плеер отмечает content только по кадру/восстановлению; диагностика content=meeting. Контракт backend/MEETING_RECORDINGS.md.

Стабилизация v598: перед тайм-аутом и показом помощи плеер заново проверяет currentTime — задержанный JS/timeupdate при продолжающемся native-видео не должен переключать источник. Отменённые таймеры проверяют свою идентичность; настоящая остановка сохраняет прежние ограниченные сроки и резервный проход. pause с media.error не отменяет намерение воспроизведения; явная пауза пользователя сохраняется. Регрессии: tests/film_player.cjs; связанные цепочки: app_rescue, player_diagnostics, meeting_player, startup_chain, payment_chain. Это исправляет воспроизведённые ошибки управления плеером, но не доказывает причину каждого сетевого/media_error на устройстве.

2026-11-13 v599 / backend v664: card-motion defaults are inline and checked against the canonical file; they no longer block HTML on a separate request. SDK order is unchanged. RF JSON responses retain their deadline and caller cancellation until the complete body is read; binary responses remain streamed. Keep both RF transport copies identical. clubPassEnsure owns one shared authorization request; each consumer can cancel its wait without sending its expired API request. TG/VK session and auth/pass deadlines are 12s including response body; VK bridge initialization waits at most 3.5s. Checkout ambiguous results are never replayed on another node.
Automatic foreign Railway storage fallback uses its API proxy while primary Selectel remains direct. Each source declares delivery; manifest.delivery denotes the primary strategy. Owner-only delivery override preserves explicit A/B tests. Signed URLs, namespace and access gates are unchanged. Tests: response_deadlines, startup_chain, payment_chain, content_security; backend test_hls_delivery, test_film_rescue, test_meeting_recordings. Actual 360p samples and Chrome native playback with the real app Origin were checked, including primary failure and meeting seek. This is not proof that every iOS/Android/VPN problem is solved.

2026-11-13 v600: bonus and meeting replay manifest GET/HEAD requests now use the same bounded hedged read as film manifests. A healthy readiness endpoint does not prove the specific manifest request can finish. Readiness/replication barriers and identity remain required; access denials are final. This does not race media segments or payment writes. Regression: tests/media_manifest_reserve.cjs (stalled headers/body, denied access, unready replica), plus existing payment/deadline tests.

2026-11-13 v604: native HLS may initially report an indefinite duration. Preserve the saved position until a finite VOD timeline permits seeking; retry on durationchange/canplay, do not overwrite it with reset timeupdate/seeking events or a failed source. Restoring the position alone is not evidence of a frame. Unit regression reproduces loss of1744s to0 in v603. Real Chrome native/HLS tests cover film, bonus primary failure/reserve resume and meeting seek. This does not establish the cause of every historical media_error or device stall.

2026-11-13 v605: guest film window exposes the existing shareFilm action as a secondary13px text button after the two conversion actions. It remains in normal flow and hides in PiP. Existing platform links/referral handling, startup, playback and checkout logic are unchanged. Legacy iframe fallback gets a64px reserved row only when its direct-child bot escape button exists, preventing overlap with purchase. Visual checks: light/dark,320/390/430/844/1440px,normal and unavailable media,PiP; Telegram/VK/web share and cancellation tests. Incident a9150110db remains unresolved: earlier film entry ready1.28s, later untargeted entry only first1s evidence,no ready/closed; no inferred network root cause.

2026-11-13 v606: a transient bot maintenance/state barrier returns503 before ready/closed can persist; the former one-shot acknowledgement then left a healthy app eligible for the server watchdog. Retry only ready/closed on network failure,429 or5xx, at1250ms and3000ms, maximum3 attempts, each with an8s complete-response deadline. Keep the same attempt/sequence and snapshot of stages. A newer sequence or target cancels pending retries; authorization failures and material-delivery requests are not retried. Existing useful-screen criteria and35s/60s watchdogs are unchanged. Isolated server tests reproduce503 => false watchdog and identical ready retry => no notification. Browser fault injection covers Telegram,VK and stalled VK bridge. Historical incident a9150110db is consistent with lost acknowledgement but its actual HTTP response was not retained; do not label its exact root cause proven.

2026-11-13 bot v186 / frontend v607: /content/app-rescue/diagnostics accepts at most12 strict ready/closed transport facts, authenticated by the existing TG/VK verifier. Only an existing attempt of the authenticated peer, younger than24h, can receive evidence. Unknown/foreign/expired attempts are discarded; no attempt, sequence, watchdog, ticket or delivery is created/advanced. Per-attempt history is capped12 and retained with existing attempt records. Browser allowlisted queue holds at most12 records for24h, excluding signatures, profile data, URLs, bodies and error text. Upload is asynchronous on successful rescue response or online, at most4batches per page, minimum2s spacing,8s deadline; failed telemetry has no retry loop. Known busy/halted maintenance responses expose only an enum reason via CORS header. SDK bytes now inline, exactly matching vendored telegram-web-app.js: v606 synthetic stalled SDK reproduced html/card_script-only parser block; v607 removes that network dependency. This does not prove historical device/network failure for b22926d696. Cold HTML interruption or a killed WebView can still prevent reporting. Regression covers auth/platform isolation, bounded history, storage errors, reload,503 recovery, SDK equality, checkout, startup and visual layout. Rollback frontend first, then bot; no schema migration or delivery receipt changes.

2026-11-14 v612: native networkState can change asynchronously after load/play.
At a short reserve deadline, recheck the still-loading final source and grant only
its remaining time within the existing20s loading window. Do not extend explicit
stallMs, healthy advancement, a paused/hidden/destroyed player, or loop beyond the
same source deadline. Two-source auto+360 timeout path remains bounded52s after
Play; media errors may fail earlier. Regression native_async_loading.cjs reproduces
the former8s cutoff with asynchronous networkState and checks exhaustion/pause.
Probe reason sample_low satisfies the API letters/underscore contract; sample_360
was rejected422 and dropped by legacy-schema fallback. Keep quality360 separately.
APP_BUILD aligned with app-v612. This repairs proven defects, not proof of the
historical iPhone user's transport/decoder root cause. No extra retries or user sends.

2026-11-14 v618: bounded diagnostic-only milestones play_requested/paused/visibility_hidden/visibility_visible (12/player), watchdog_late (>2s past its scheduled deadline,4/player). Playback timing, pause handling, failover and emergency delivery unchanged. Profile request vs render failures: at most2/page, enum/status only, authenticated backend diagnostics branch with no marketing or account side effects. Historical f2e47c804c root cause remains unresolved; lastProgress age alone cannot distinguish pause from suspended JS.

2026-11-14 v618 parser dependency fix: meeting-recordings.css/js, player-diagnostics.js and film-player.js are embedded byte-for-byte at their original positions. Keep canonical external files and parity test; do not change order. Browser fault injection proved any one of the4 separate requests could block main afterSDK; embedded build reaches main with all4requests unavailable. This identifies a reproducible startup failure class, not proof of the network cause for historicalmeeting_31. HTML +~36KB (~1.2%). Playback decisions unchanged.

2026-11-14 v622: shared native video sizing now fills its media rectangle with
object-fit:contain, including library bonus items (previously only funnel and
meeting contexts constrained the actual video). Library native slots keep help
in normal flow outside the media rectangle; vertical/horizontal wrappers retain
9:16/16:9 and fit viewport width/height. Expanded help no longer clips or overlaps
the title. No source, watchdog, authorization or delivery behavior changed.
Verified old CSS overflow, 20 library viewport/theme/orientation layouts, existing
player/rescue/meeting tests and full funnel fallback browser checks.

2026-11-14 v623: compact guest film window reduces the unused space below hidden
help (36px visual gap to the primary action) and scales the video down on short
viewports. Visible recovery actions retain their reserved row. Native video
controls remain unchanged; no custom seek/fullscreen controls were shipped.
Six short-window/theme browser checks keep the primary action fully visible and
exercise manual/automatic fallback. OS fullscreen in macOS Telegram remains
unconfirmed; do not claim this layout change enables it.

2026-11-14 v624: desktop fine-pointer/hover native portrait players use the card
width, with object-fit:contain preserving the picture. WebKit inline controls
can drop the complete timeline when the native video box is too narrow; CSS
must not force its controls into a portrait-width strip on desktop. Touch
layouts and PiP retain prior dimensions. No custom controls or player changes.
12 funnel viewport/theme/input checks and 20 library layouts passed; 38 tests.
Fullscreen is separate: installed Telegram 7.4.4 pins lib_webview 0948a2996df1733dc71f9374cef67347700ecb24,
which does not enable WKPreferences.elementFullscreenEnabled. System default
measured false on macOS 27.2.1. This frontend change does not enable host-level
fullscreen and is not evidence about historical VPN playback incidents.

2026-11-14 v625: film-target startup keeps portal/catalog deferred, including
library blocks moved onto home. Minimizing the film or explicitly browsing home
starts one shared in-flight hydration of portal, streams and library; the existing
video element stays in PiP. A hidden-shell film entry uses deferContent demo setup;
normal demo entry loads the real portal too. Public calendar event titles remain
visible and each guest event/replay offers a paywall button even without a join
URL. Direct guest replay entry opens paywall before protected requests; paused
members retain the existing server-checked recording route. No access grants or
backend projection changes. 28 tests plus four full browser flows (two widths,
two themes) cover deferred requests, PiP identity, catalog, previews and paywalls.

2026-11-15 v629: Android native HLS media error 4 may switch once to bundled
HLS.js when supported; native playback is never delayed by optional preload.
Position survives the switch, recovery still requires actual progress, and
source/quality retries remain bounded. Bootstrap /users/me?bootstrap=1 is a
read-only hedged request. The separate visit request runs once per session
identity with rfNoRetry; it must never be raced against the reserve. Rescue
messages and videos are not replayed by these fixes.


2026-11-15 legal baseline (app v632 / bot v205 / backend v693): promotional
film requires separate versioned data and advertising choices. Refusal/closing
does not grant access; paid service access keeps priority. Native film sends and
rescue delivery check consent before claiming any delivery receipt. Consent
pauses preserve nurture cursors, receipts and retry budgets; no chains are enabled
by this release. Film manifests require a short-lived token checked against current
choices; non-film lesson/meeting access is unchanged. UI startup waits for late
inline modules; guest shell exists before the consent modal can be dismissed.
App leave-after-refusal alerts require an actual pagehide signal and no return for
90 seconds; neither closing a dialog nor silence in a bot proves departure.

2026-11-15 v637: four-arrow fullscreen overlay expands the existing video/container without replacing media; CSS fallback and Escape restore the same element. Explicit film reload saves the current or last known position before location.reload(), preserves launch/auth/settings/choices, and is bounded to once per ten minutes per launch route. No automatic reload based on missing Boomstream events. No receipts, chain cursors or video deliveries are reset. Wife incident showed Timeweb manifest403 followed by Selectel playback; cause of403 remains under investigation. Tests: video_controls, film_player, inline_player and full frontend suite.

2026-11-15 v639: one automatic film reload after confirmed native film_unavailable, only foreground/online and once per launch per ten minutes; preserve position and all settings. Never infer Boomstream failure from silence or reload on manifest403. Requested bot video remains in app while ready=false; next click checks the existing receipt, and only confirmed handoff is cached.
Automatic reload carries only the previous diagnostic attempt UUID; the new frame/recovered event can resolve that exact film incident for the same verified Telegram recipient. Server keeps the original technical-chat message receipt and edits it; page load/play alone cannot resolve it. Late old batches cannot undo the recorded reload recovery.

2026-11-15 v640: explicit watch-in-bot navigates after response or two seconds, whichever comes first. Keep one in-flight keepalive request per identity/material; late responses update the cache without reopening chat. Confirmed queued receipts reopen without another request. Backend v699 returns425 for a missing well-formed film grant so RF transport can consult the other ready replica; existing revoked/expired grants still403. Reproduced identical fresh grant: Selectel200, Timeweb403, Timeweb200 five seconds later. No CDN/S3 permission changes.
Film manifest retries only HTTP425 for up to eight seconds of synchronization waiting, with a visible spinner; normal200 and final401/403 are immediate. The original request cancellation/deadline remains active.

2026-11-15 v641: film consent dialog starts one background warmup of bundled HLS decoder and first-party API connections; its existing poster loads concurrently. No manifest/video request or consent mutation during warmup. The synchronization spinner now reads «Загружаем фильм…».

2026-11-15 v642 / backend v700: consent-time anonymous preloading is limited to segment00000 (at most eight seconds) of the public named-film catalog, in360/720. The public startup route cannot select other segments or private namespaces. Only an authorized full manifest with matching warm_film reuses the exact cached startup URLs; normal direct delivery is unchanged when there was no matching preload. Decline/dismiss aborts unfinished downloads. Explicit accept starts native playback only after the consent write succeeds; autoplay rejection retains the normal play button. No pre-consent playback, diagnostic viewer identity, full manifest or delivery request.

2026-11-15 v643 / backend v701 supersedes film token/startup limits above: the public named-film catalog and all its HLS segments are anonymous. Stable /media/film-hls URLs have no grant, signature or expiration, and use immutable caching. Both API origins are read without account/RF wrappers; first complete valid catalog wins, loser is cancelled. Consent still gates UI playback and bot sending, not downloading public film bytes. Background sequential360p/720p prefetch continues throughout consent, stops at playback/close, and shares exact HTTP cache URLs with playback. Public proxy reads fall back between storage providers. Existing signed URLs remain supported for old clients; bonus/meeting namespaces still require membership and signatures. No chain state or message receipts changed.

2026-11-15 v644: film consent is checked before constructing its modal/backdrop. A positive saved choice continues the existing route without a dialog or shown event. Pending checks coalesce repeated film entry; late cancelled replies cannot open a modal. Network failure leaves the application visible and reports a toast, never inferring refusal. Explicit settings still open immediately. Automatic account prompt skips granted consent and active film checks.

2026-11-15 v645 / backend v702: bonus/meeting HLS keeps membership gates and
namespace-scoped expiring signatures. Ordinary new manifests use proxy delivery
for both sources; each segment can fall back between stores. Owner direct A/B
override and old signed direct links remain compatible. Shared player avoids
restoring subsecond startup timestamps on source replacement. One bounded
diagnostic comparison now starts at sustained film_stall (or final failure),
so closing before exhaustion need not erase transport evidence. No probes on
healthy playback, no duplicate comparison at exhaustion, no new delivery calls.
Bonus diagnostics are titled Bonus, not Film; existing incidents are untouched.
Boris a6b95393: free first masterclass lesson, not proof of403; initial decoding
on both routes but no advancing playback. Initial12s360/720 match both stores
and decode correctly; exact historical iOS cause remains unconfirmed.
Continuous foreground waiting per source is now capped even when seeking/metadata
callbacks re-arm timers. The budget resets only on real progression, explicit
pause/visibility suspension or source change, not on a playing callback alone.
Regression: old player stays loading with repeated seeking; fixed player exhausts
auto+360 sources within80seconds under that fault. Normal no-seek timeout path
retains its existing52second bound. No automatic refresh/delivery was added.

2026-11-16 v650: resource cleanup is scoped to invite previews, live-chat polling,
and hidden audio UI. Bonus and meeting callers explicitly request a 30-second
HLS back buffer; the funnel caller omits the option and retains the previous
HLS configuration. Funnel initialization/preload/start/fallback block remains
byte-identical to v649, protected by resource_economy.cjs. Do not apply the
buffer option or change preload to the funnel without a new instruction.
Chat polling is single-flight with a 12-second response/body deadline, aborts
on close/hide, ignores stale generations and resumes on visibility. Hidden
invite slides pause; closing unloads sources, reopening plays only the active
slide. Audio playback continues while the full UI is closed; that UI catches
up on open/visibility. Browser regressions cover actual native/HLS playback,
forward/backward seeks beyond the flushed buffer, source switch, audio seeks,
and preview close/reopen; no physical-phone battery saving percentage claimed.

2026-11-16 v651: authenticated bootstrap/catalogue reads wait for the shared 12s
account-pass operation before starting their 7s RF read budget. The caller's
absolute deadline/cancellation still covers both; public film/onboarding manifests
and preloading bypass the new hook. A scaled cold-login regression reproduced
profile cancellation before any /users/me request; it now succeeds. This is not
proof that every reported mobile failure has this cause. Caught profile failures
also call the existing bounded technical reporter; its public endpoint bypasses
auth waiting. Offline delivery remains dependent on connectivity. Consent dialog
uses fit-content height and scoped header spacing. Fullscreen control is compact
and offset to the side; player JS and funnel logic remain unchanged.

2026-11-16 v652: incident mitigation rolls back all v650 resource-economy changes
(previews, chat, audio UI and optional HLS back buffer) to the previous behavior.
The v651 cold-auth/profile diagnostic correction and requested CSS remain.
film-player.js and meeting-recordings.js exactly match yesterday f3221fd.
This rollback removes an unproven variable; it is not proof of outage cause.

2026-11-16 v653: initial native HLS at position zero may retain its first source
until 8s (previously 4s) only after valid metadata with NETWORK_LOADING and no
first playing event. Empty/no-metadata sources still switch at 4s. Explicit
stallMs, resume/seek, user pause and source exhaustion remain authoritative.
The whole no-seek native fallback path is bounded at56s in this metadata case,
otherwise52s. startup_loading_grace is bounded lifecycle evidence. Preload and
funnel initialization remain byte-identical to v645; no media URL/cache changes.
Observed v652 incident: metadata1.95s, first-source discard4.64s, fallback
recovered17.54s with intervening pause/play events. Those user/browser pauses
are not attributed to the timer; the premature-discard defect is reproduced
separately. Regression: native_start_grace, native_async_loading, film_player.


2026-11-16 v654: the read-only POST /auth/pass now uses bounded hedged delivery
like bootstrap reads. The handler verifies signed launch/session credentials and
issues a signed pass without creating a session or changing business state.
After 900ms a ready replica may answer; return barriers, final403, one shared
idempotency key, caller cancellation and the independent12s auth deadline remain.
Session creation, verification and checkout writes are not hedged. Regression
reproduces stalled headers/body with a healthy readiness endpoint: v653 waits
until the profile15s deadline without contacting the reserve; v654 loads the
profile through the reserve in0.92s in the same browser fault fixture. This is
not proof of the reported German VPN root cause. All player/preload source bytes
are unchanged. Tests: auth_pass_reserve, response_deadlines, payment_chain,
startup_chain, app_rescue, inline_player, funnel_unchanged and playback suites.

2026-11-17 v655: the first inline script installs bot-transport.js before rescue
captures fetch. Only canonical /content/* bot requests are mapped to existing
direct Selectel /club-bot and Timeweb bot endpoints. Read-only health probes
select a running main bot; signed requests are sent once, never automatically
replayed across nodes after an ambiguous response. Health is not writer authority:
existing fencing, lease, maintenance and receipt protections remain authoritative.
PDF navigation preserves the signed path/query on the selected direct node.
Primary Caddy must expose /club-bot/health (rewrite /) and /club-bot/content/*
(strip /club-bot) to 127.0.0.1:18092 before publishing this frontend. Other bot
paths are not exposed by this route. No player/preload code changed. This removes
DNS switching from these application requests, not the safe bot activation delay
or external provider callbacks. Tests: bot_transport, app_rescue and player/payment
regressions. Keep inline and standalone bot-transport.js identical.

2026-11-17 v656: explicit seeks receive a fresh bounded 8s segment-loading window; restoring the saved position after source replacement preserves its existing budget. Real advancing frames clear seek state. Startup/preload selection, cache, media element and authorization are unchanged. Tests cover repeated scrubbing beyond20s, stalled seek fallback, paused seek, and internal restoration. This repairs a reproduced premature-fallback path, not every possible device/network stall.

2026-11-17 v657: CSS fullscreen keeps ancestors above sibling sheets and removes
animated/filter containing blocks. Media nodes, playback, preload and seek JS
remain unchanged. Bonus controls have compact labels and separate close space.
Guest phone login has a direct return; subscription-denied quizzes link to the
existing access page. No payment/membership changes. Telegram desktop reproduced
the hidden player; browser CSS regression covers 320/390/844/1440 widths.
Full suite: 199 passed, one existing stall_probe failure also reproduced on
unchanged HEAD 6035628. The test was not changed; film_seek_recovery passes.

2026-11-17 v658: guest quiz screen explains access and offers the existing free
quiz. Purchase navigation dismisses material layers with their own handlers,
pauses audio without replacing its source and hides mini controls on tariff pages.
Audio cover fits short screens; magazine dialog scrolls within the viewport.
Film player, preload, seeking, membership and payment creation are unchanged.

2026-11-17 v659: audio artwork falls back from lesson square/wide image to
its stream image (same slug-prefix membership as the backend). Reuse the stream
catalog request; late delivery updates image nodes only. Broken images advance
through bounded fallbacks. No audio source, playback or seeking changes. Compact
full-player artwork remains visible on short screens. Catalog audit: 62 lessons,
23 own covers and 39 stream fallbacks, all selected image URLs loaded.


2026-11-18 v661: bonus player alone opts into adaptiveRecovery. Two native
progress timeouts within five minutes retain the position and choose 360p on
the next source; one recovered frame no longer resets this short failure history.
Manual quality selection resets it; old unrelated stalls expire. Film funnel,
preload and seek deadlines are unchanged. This improves repeated-stall recovery;
it does not establish the network cause of every iOS timeout.

2026-11-18 v663: anonymous refresh does not request
/users/me with a missing identity and does not emit a false profile_http_401.
Authenticated failures retain the existing bounded diagnostics. Playback,
manifest routing, rescue delivery and startup readiness are unchanged.
Pack entry opens an existing member-only card surface; it does not open a card
or award points until the participant explicitly chooses one.

2026-11-18 v664: card motion uses Telegram sensors only with signed initData.
Web users can explicitly request browser sensor permission; denied or absent
sensors retain pointer tilt. Card navigation reaches the mobile viewport edges.
No changes to startup, identity, video playback, or payment routes.

2026-11-18 v665: pack navigation occupies its own viewport row. Card size
tracks the available scene height; long details scroll independently. Framed
art uses the same inset window as the collection. Single/two-card packs use
their actual count. Web sensor consent is one shared dialog per app session,
with persisted decline and session-cached browser permission, never a button
under each card. Startup, payments and material playback remain unchanged.

2026-11-18 v666: both motion choices survive app reload. Saved approval starts
passive sensor listening without requesting browser permission again. It is
not evidence that OS permission is still granted: if events are unavailable,
pointer tilt remains active. No repeated consent popup on entry.

2026-11-21 v677 / bot v224: a first content frame after shell-ready sends one
new ready snapshot (with the same bounded ready retry policy). Previously
content stayed only in memory, so permission_film could miss real playback.
Permission-triggered quiet_film delivery no longer creates a false app-failure
incident; actual delivery failures and real rescue watchdog alerts remain.
Independent anonymous Railway evidence is described in CLIENT_DIAGNOSTICS.md.
No playback, source, preload, seek or payment behavior changes.

2026-11-21 v680: one early CLUB_BUILD_ID feeds startup and independent diagnostics;
parity test checks the release marker/display build. Resource failures retain only
allowlisted asset names (otherwise a fixed tag category), at most4 distinct/page,
no signed URL/query/error body. Pending telemetry retries every2s within existing
12-request/40-fact caps. Profile errors distinguish HTTP/network/timeout/invalid
response/render; a manual retry repeats only the existing bootstrap flow. No
player, payment, rescue-delivery or bot-chain changes. Historical unknown failures
remain unknown; a successful new launch does not prove the previous screen loaded.

2026-11-21 v681: existing fullscreen control now covers live mini/full iframe,
legacy replay (member/guest), legacy sales popup, lead magnets and help videos.
Media nodes stay in place. Close/paywall exits CSS/native expansion; cleanup
invalidates a pending fullscreen request. Escape handles only CSS expansion in
capture phase. Shared native film/bonus/meeting playback/source/preload logic is
unchanged. 51 focused tests; full suite243/245 passes with the same two existing
fixture failures (film_share, participant_route_cards). 30 Chrome browser cases
cover native/denied API,320/390/1440,iframe/video identity,cleanup and guest wall.
Real masterclass/i1 plays/seeks and expands with both mechanisms after this patch.
Physical Telegram/iPhone behavior remains unverified. Rollback by reverting this
frontend-only commit; no DB, access, chain or media changes to undo.


2026-11-21 app v682 / backend v719 (prepared): quiz recommendations use existing
lecture l_<safe-slug> link adapters, never claim native video delivery. Final video
unavailability and audio failure report content_error for this lecture. Public
media manifests sign only immutable, verified, physically short learning-preview
objects; no full-file fallback. Shared new guest keeps the film bridge; existing
funnel completion selects post-film context, and members get a lecture. Active
media survives delayed gift/result rendering. New recommendation cards are additive
to the personal plan: frozen seed, marks, ordering and old scoring are unchanged.
Disable learning_recommendations_config.enabled first for a quick rollback; preserve
user documents and restore app v681/backend v718 with release-specific reverts.
Physical iPhone/Telegram and native bot delivery of the new clips are not tested.

2026-11-21 v683: bounded AbortError evidence records exact exception identity for owned play/fetch/API operations, sanitized source locations, and passive recent media context. Unknown identity stays unknown; temporal neighbors do not establish cause. Existing player behavior and global error delivery are unchanged. The independent Railway receiver accepts optional strict trace metadata (abort_trace:1); ship receiver before client. No tokens, signed URLs or free text in trace. Roll back frontend first to v682/085f3b1; receiver remains backward compatible.

2026-11-22 v686: post-film experiment is opt-in via one server config. An absent
public availability flag preserves the old flow without additional requests.
New guest branches reuse ClubFilmPlayer; no playback/preload/source algorithm
changes. D uses bi_masterclass__i1, B/C use l_<safe-slug> rescue targets already
supported by the bot. A retains existing quiz-to-lecture rescue. No native copy
is promised. Disable guest_experiment_config.enabled and clear pilot_ids to
stop assignments and restore the old flow; preserve experiment documents.

2026-11-22 v688: the pinned Timeweb runtime lacks /guest-experiment and /learning.
Those namespaces use Selectel only, after readiness and the existing peer-sequence
barrier, without changing the global active route. Mutations retain one operation
key and are not replayed on the older node. Missing experiment availability in
reserve settings is discovered on Selectel for this feature only; other settings
are retained. A closed screen cannot reopen after late discovery. If Selectel is
unavailable, the experiment falls back to the old post-film flow; no reserve
feature support is claimed. Playback/preload, payment routing and DB are unchanged.
Rollback: stop the experiment via versioned config, then revert this frontend
commit to v687; preserve assignments and test history.

2026-11-22 v689: normal signed Telegram/VK startup now calls the existing guest
experiment resume hook after profile/settings/portal settle, while still on home.
Previously only enterDemoMode/web fallback called it, so an existing guest profile
reopened home despite a saved assignment. No assignment is created by resume;
member and explicit-target guards remain in maybeResume. Splash deadline is
unchanged. Tested full page reload with an existing guest profile and reserve
settings, plus native Telegram testing. Rollback: revert this commit to v688.

2026-11-22 v690: reset the shared quiz overlay scroll only when rendering a
new/resumed guest branch, so A's long recommendation does not hide C's heading
and initial conversation. Individual trainer replies keep their current scroll.
No player, payment, assignment, or rescue changes. Native A→C issue reproduced
in Chrome at 390×600 before this change (scrollTop85); regression is in
club-continuation-2026-11-20/work/mac-guest-pilot-22/route-browser.cjs.
Rollback: revert this commit to v689 / a851778.

2026-11-22 v691: honor #gx-next[hidden] explicitly. The generic quiet-button
CSS overrode the browser hidden rule and displayed a dead next-content link
on the finished experiment. Native Telegram and browser regression reproduced
the visible link; only the experiment selector is changed. Rollback: revert
this commit to v690 / 8e5359e. No media, transport or payment changes.

2026-11-22 v692: replace the legacy guest home panel with its single existing
film/resume button. Remove the heading, instructions and parallel library,
games, quiz and tour actions from this panel; main navigation remains. Reuse
the existing introduction button styling, retaining guestRouteFilm, saved film
position, replay and member/paused visibility guards. No film player or
experiment assignment changes. Rollback: revert this commit to v691 / eff7acb.

2026-11-22 v693: guest branch screens and learning recommendations use the
existing carton/deep-glass backgrounds, raised cards and orange glowing CTAs.
The compact guest home button uses the same orange treatment. CSS-only visual
change plus build markers: no player, routing, assignment or payment changes.
No transformed/filtered player ancestor; lite/reduced-motion disable animation.
Rollback: revert this commit to v692 / 940416e.

2026-11-23 v714 / backend v729 (reserve v711): material-history records the
format, stable target, last action and supported position in private replicated
documents. Continue takes precedence over welcome/live suggestions when an
unfinished material exists. Audio uses the existing queue, video uses existing
bonus/meeting/learning engines, readers retain scroll, games use their existing
session authorization. External Telegram/VK entries describe an opening only.
No rewards or viewing receipts are derived from history. No player source,
preload, recovery or payment algorithms change. Writes are bounded, debounced,
account-scoped and preserve newer rewinds; read failure retains local history.
Rollback frontend before the server; preserve material_history:* documents and
all user progress. Library editorial changes have a separate field-only backup.

2026-11-24 v715: sales-timer.js and the current public Boomstream SDK are
embedded byte-for-byte at their original script positions. The SDK URL with
v=1.1.1 currently serves internal version1.5.0; the fetched bytes are pinned
in boomstream-sdk.js. No external SDK/timer download is needed after HTML.
Keep bundle parity and test SDK iframe binding plus main startup with network
blocked. Existing native playback, consent, rescue and payment logic remain.
The historical05:22 profile AbortError is not attributed to these assets;
its network root cause remains unknown. Rollback frontend to d9ab5bd.
The existing profile Retry button now stops click propagation to its parent
subscription card. Retry remains manual and uses the same bootstrap path.

2026-11-25 v717: review purchase CTAs are absent for members; content buttons
await the exact lecture route with visible pending/error feedback. A late library
refresh preserves that selected lecture. Existing l_/la_/li_ adapters are reused.
The bonus bar shares the level slot (including games), and its list unfolds down
from that bar; member/expiry dismiss it. The 90% film milestone quietly resumes
the server window immediately. Failed deadline reads do not invent a fresh window.
Bonus scarcity remains OFF at Denis's request; the list states that availability
is not limited by the timer. No player sources, playback or payment creation changed.

2026-11-25 v718: member-only bonus preview uses separate in-memory deadline;
no film marks, membership changes or checkout. Owner requested automatic visual
preview for @sex_sells; only that current Telegram username plus member status
qualifies. Stop suppresses it for this WebView session. Profile debugging can
restart preview manually. Existing guest debug flow is unchanged. Bonus sheet
open/close explicitly refreshes native-back/header visibility state.

2026-11-25 v719: requested @sex_sells preview no longer requires isMember.
The user's screenshot showed guest-style home, excluded by the prior condition.
Account targeting calls a separate visual preview directly, never the guest
film-done debug path. Existing real deadline is restored on preview stop.
Full guest-profile startup and member preview are tested; no account access writes.

2026-11-25 v720: bonus bar and dropdown reuse the actual light/dark level-card
surface rules. Restore the level-style recessed track and softly pulsing fill.
Normal15-minute and isolated preview fill widths derive from remaining time,
not animation elapsed time; reduced-motion disables pulse. Popup unfolds as a
continuous bottom-rounded extension with existing orange CTA and raised items.
No deadlines, membership, player, payment or delivery behavior changes.

2026-11-25 v721 corrects the prior bonus layout: fixed compact level-style row,
small timer, same track, safe-area top14px, maximum488px. Place bonus bar under
body to avoid scroll/transform ancestors; active bonus hides the large brand
header and reserves96px in shell. Popup remains anchored to bar on scroll.
Normal level UI and actual deadlines unchanged. Real scroll600px and cross-view
checks pass in both themes/390,900px. v720's flow placement was incorrect.

2026-11-26 VK access handshake: vkjoin_<native-ticket> is handled before marketing, in the main VK app. Verify the signed VK launch and reuse the existing atomic link-ticket merge/replay checks. Source access requires an authenticated member. Rescue records only vk_access, never the ticket; its fallback returns to nb_plat2 without claiming linkage or group membership. Old subscribe mini-app links preserve the ticket and offer the main-app continuation. The legacy Salebot app7062840 is no longer the membership access path. Actual groups.isMember must confirm approval; a click or HTTP 200 does not grant membership.

2026-11-26 v728: personal paid-invitation claims use the same token for at most three bounded attempts after lost response, transient routing status, or explicit manual_claim_pending. No card charge is created. Identity conflicts and malformed success are not automatically repeated. Only the rendered, server-confirmed access result marks gate-ready; waiting and network errors do not. Backend atomically commits access, receipt and completed invitation before optional Telegram links; an existing receipt takes precedence over an abandoned claiming lock.

2026-11-27 v729: VK access sheet explains account linking and group application. Fresh membership checks never reuse a cached positive flag after a negative or unavailable platform response. Expired native link tickets offer the stable Telegram entry startapp=vk, without persisting or replaying a private ticket. Shared channel links contain no credentials; per-person tickets remain generated inside authenticated access. Request notices and confirmed approval are recorded server-side; UI never reports membership from HTTP success alone. Payment/player/rescue flows remain unchanged.

2026-11-27 v730: profile bootstrap interrupted while WebView is hidden gets one
fresh read-only attempt after foreground return. Foreground-only failures and
HTTP authorization errors keep the existing explicit error/retry UI. The legacy
visit is outside retry, and its per-user side-effect guard is unchanged. Evidence:
15:05 MSK v728 timeout followed hide at startup (anonymous timing correlation,
not a proof of transport root cause); probes were healthy afterward. Tests cover
return before/after timeout, persistent failure, auth refusal and listener cleanup.

2026-11-28 v732: bot route health probes allow5s instead of1.8s. Exact owner pack attempt675ea2fd had useful-ready3.131s, three failed acknowledgements, and separate successful bot-health2.597s. Regression replays2.6s health and verifies a single signed ready POST. Active-main/db verification, caller cancellation, no replay of writes, and watchdog thresholds are preserved. Midnight attempt77ffb44b has only html plus anonymous resource event; its full-screen outcome and resource identity remain unknown. Incident counter wording now says registrations, not JavaScript errors.

2026-11-28 resource evidence: early independent diagnostics capture allowlisted static asset name, element type, provider category, available ResourceTiming HTTP status/duration, CSP block, media error code, visible/offline flags. Unknown browser error stays unknown (never infer DNS/TLS/CORS). SHA256(origin+pathname) correlates dynamic/private assets; query, fragment, credentials and raw paths are not stored. At most4 unique assets; stronger CSP/HTTP evidence replaces generic evidence. Resources flow into signed rescue status and durable attempt/incident with attempt UUID; no readiness, access or delivery behavior changes. Registry resource-assets.json is copied into bot app and gateway; Docker/package must include it. Independent gateway accepts old records and strictly rejects unlisted labels/raw URLs. Keep inline client-diagnostics.js byte-identical. Browser test real404 andCSP; schema/signature/seq regressions. No retrospective cause can be invented for older generic events.

2026-11-28 VK linking recovery: old direct club-group links in app use authenticated access flow; verified outbound group navigation bypasses interception, including VK popup fallback. Unlinked VK access errors offer stable Telegram startapp=vk. New group-join requests without paid identity offer the same self-service route only when group messages are permitted; manual/blocked chats and bans remain excluded. Durable attempted marker and message receipt prevent replay of unknown sends. No membership inference from names, no grants, no payment changes. Existing vk_access rescue adapter and signed native ticket remain authoritative. Historical Stanislav request had no issued ticket; original clicked URL is not logged and cannot be identified retrospectively.

2026-11-28 v735: hidden stream image has no src until real cover exists; clearing removes the attribute. Browser reproduction confirmed empty src emits image error and resolves to document URL, matching resource key4f427e014f47 across affected users. Missing lecture artwork now immediately uses existing placeholder/no-image layout rather than invented images/lectures/<slug>.jpg (directory absent); keya9b6a6e6 matched funnels_p01_l11_lecture.jpg404. Resource owner alerts include attempt/type/origin/cause/http/online/visible and hash when available, never raw URLs or query credentials. Empty src classified from attribute before browser URL resolution. Profile timeout639993bc coincides with failed Selectel API/bot probes; Railway probe83ms, subsequent launch3.7s. No unsupported network root-cause claim and no change to failover or retries.

2026-11-28 v736: bootstrap RF read budget is12s instead of7s (caller remains15s). One fresh read-only attempt follows transient foreground AbortError/TypeError as well as WebView resume; offline and HTTP authorization failures do not retry. No legacy visit, checkout or write is repeated. Maximum foreground request budget30s across two attempts. RF failure evidence records bounded node/phase/elapsed/status only; final profile alert includes both attempts without query, identity, credentials or raw error text. A scaled fault fixture reproduces old7s exhaustion while reserve readiness+body need8.9s; new budget succeeds. The historical12:23 connection failure cannot be assigned to DNS/TCP/TLS from retained evidence.

2026-11-28 v737: resource hash7674abc31c03 matched digest issue2 cover
/media/digest-decor/dg2-mv5znehm.jpg on the API domain. Failed image load
lasted30.495s after successful app/profile readiness6.161s. The exact public
artwork is mirrored byte-for-byte under images/digest/issue-2-cover.jpg and
mapped only from that legacy URL in digest shelf/art/decor renderers. New
editorial URLs remain unchanged. No general image errors are suppressed.
Isolated browser: old API blocked =>3 broken images, new local asset =>3
loaded images and0old-APIrequests. Historical network phase remains unknown.

2026-11-29 v738: proactive image inventory found missing icon-192 and reveal
stage/sigil/plate paths (screens/ directory), plus four reversed screens/
paths in pack-lab. References now use existing verified assets, including
home/promo-kit and notification icons. A static integrity test checks literal
image paths across shipped HTML/CSS/JS/catalogues with correct base paths.
Public lecture/digest/story covers are mirrored byte-identically under
images/content; production catalogue pointers switch only after CDN hash
verification. Private card storage and signatures are not moved or exposed.
258 local images decoded in isolated Chrome; 2602 storage images readable;
12 raw private URLs correctly resolve through the API instead of direct S3.
No startup transport, payments, identity or access changes.

2026-11-29 v739: enable existing adaptiveRecovery for the film as well as bonuses.
Incident e559db11-222c-48c4-8d29-995afb30eff6 had native iOS stalls
with 6–7 seconds buffered and repeated server switches at auto quality.
Two progress timeouts within five minutes now select the existing 360 rendition,
preserving the position; explicit pause and quality controls remain respected.
This is a bounded recovery improvement, not proof of the underlying iOS decoder
or historical network cause. No real-device recovery is claimed.
Rollback: revert this release to f40f05e; no data migration.

2026-11-29 v740: make existing repeated-stall 360 recovery the default for
native HLS/MP4 with a low rendition; explicit adaptiveRecovery:false opts out.
Only stalls after resumed playback count (failedSources is empty), preserving
the old complete-outage fallback sequence, source deadlines and exhaustion.
Startup, HLS.js ABR, audio, no-low sources, user pause/seek/quality controls,
media element reuse, signed URLs and routing remain on their existing paths.
17 player tests and 25 startup/transport/Android checks passed. Includes healthy
10-minute playback, intermittent stalls, 360 position recovery, native complete
outage and bounded exhaustion, no-low/audio/MSE exclusions and inline parity.
No authenticated Railway route was introduced. Rollback: revert this release
to a484f5f; no database or server change. Real iOS recovery not claimed.

2026-12-04 v744: bootstrap's outer API deadline allows27s for the existing12s
authentication preparation and12s RF read, including JSON. Previously the15s
outer timer could cancel a valid cold profile read after only3s. The actual read
deadline remains12s; there is still at most one transient read-only retry, no
retry on403/offline, and no visit/payment replay. Foreground outer ceiling is54s
across two attempts; cached-pass outages still exhaust the two12s read budgets.
Virtual-clock regression runs the real pass wrapper, RF transport and API caller,
reproducing the premature cancellation in v743 and checking slow headers/body,
final authorization refusal and bounded persistent failure. This does not prove
the network cause of the21:43 report. Player/preload, SDK, rescue acknowledgements,
access checks and server routing are unchanged. Rollback this frontend commit
to32d8f5f; no database or server change.

2026-12-05 v746: card/karta/subscription entry uses a confirmed identity-bound bootstrap profile. A four-second generic route deadline no longer sends an unconfirmed member to payment. Financial entry has a bounded wait, explicit retry, and late-close protection; it never creates checkout or starts card change automatically. Bot fallback card link opens a separate confirmation backed by the existing server method. Other routes, player and transport remain unchanged. Regression: finance_entry, startup_chain, payment_chain, app_rescue, inline_player; mobile light/dark safe error preview. Historical Darya failure is consistent with the reproduced route defect but lacks client telemetry for exact attribution.

2026-12-05 v747: opt-in non-RF transport. A confirmed network failure may show
connection help; healthy startup does not fetch/import any relay component.
«Я из РФ» clears the per-tab route choice and offers VPN advice, reload and the
existing bot escape. «Я не из РФ» checks the authoritative switch, imports the
bounded OHTTP client and reloads the same launch URL. Existing auth wrapper runs
before encryption; ordinary RF transport remains intact. No automatic replay of
ambiguous writes. The owner switch OFF clears the choice when detected and future
calls use the old transport. Private key/replay records stay on RF; Railway carries
ciphertext. Static/media/device reachability still needs real carrier validation.

2026-12-05 v749: a terminal network failure while hidden retains one deferred
connection-help request. Foreground return displays it once, without fetching or
polling; successful profile close cancels it. Library network-error state offers
an explicit connection-help button with bottom navigation clearance. Normal RF
transport, retries, player, encryption and relay control are unchanged. Fully
blocked visible Telegram fixture already showed help before this change; the
Ukraine tester's precise historical cause is not established by screenshots.

2026-12-06 v751: passive media-error help only after explicit non-RF selection.
Visible unmanaged audio/video failures or exhausted non-film managed players may
show a dismissible explanation once per page. Hidden/aborted loads, normal RF,
recoverable player events and a healthy playing video do not trigger it. The
component makes no requests, changes no routing, playback, source or quality state.
Reload is explicit and retains the current route selection. Copy says “средство
для изменения IP-адреса”; it does not claim an identified IP block or guaranteed
recovery. Rollback by reverting this frontend release to2b49f97/app-v750.

2026-12-06 v753: when both Android native HLS routes fail after playback,
the existing low-bandwidth recovery pass switches to the warmed HLS.js engine.
This covers empty-buffer starvation without media.error, previously excluded
from the decoder fallback. Resume loads from the saved HLS startPosition;
the last recovering source retains its bounded 20-second loading window.
There is no extra retry cycle. iOS, unsupported MSE, healthy native playback,
pause, source/quality controls and bot rescue remain on their existing paths.
Only advancing playback reports recovered; metadata/playing/seek do not.
Alexey attempt f547175c-ce02-4806-ba6c-970ac907bc1b stalled at172s and all
recorded fallback attempts reused native HLS. The first network interruption
is not attributable to a particular carrier/server from HTTP0/timeouts.
Regression:63 targeted checks; real browser/video native-loader fault at172s,
old player remains native and exhausts, fixed player resumes with HLS.js.
Desktop Chrome with Android UA is not a real Telegram/Android device check.
Actual app player markup/CSS visually inspected at320/390/1440, light/dark.
Rollback this frontend commit to2ecae15/app-v752; no database change.

## app-v754 — profile and rescue visual consistency (2026-12-06)

Reworked the own-profile summary, editor and independent rescue panel with
compact grouping, shared warm/lilac and dark/violet surfaces. Photo selection
uses a labelled button and the original native file input/crop/save pipeline.
The rescue panel carries its own scoped styles in the first inline script;
no dependency, timer, recipient, delivery, routing or ready semantics changed.
43 profile-entry/startup/rescue checks passed. Isolated Chrome checks at
320/390/1440 in both themes covered the actual embedded CSS and profile code,
photo selection/crop/save, premium fields, action dispatch, and rescue without
main CSS/SDK plus late-ready removal. No real participant data was changed.
Rollback frontend to700574f/app-v753; backend and bot are untouched.

2026-12-06 v757: published lecture cards show a labelled quiz action. Quiz intro
and result screens return to their exact lecture through openLectureByKey,
retaining normal identity and recording-access checks. No direct media links,
new rescue target, player, delivery or watchdog behavior. Review previews run
only in the private dashboard and never create participant attempts or rewards.

2026-12-07 app v759 / backend v795: published lesson quizzes are open to verified
nonmembers and server-issued anonymous sessions. Existing play_<invitation> routes
remain the exact target; no new rescue adapter or native film delivery is implied.
Guest attempts/referrals can be claimed by verified identity; no membership or
media entitlement is granted. Quiz result CTA uses the ordinary lecture card,
free preview and paywall. Quiz API alone is pinned to upgraded primary with the
existing readiness/peer-sequence barrier; its writes are not replayed on reserve.
Native Back still follows the existing layered navigation. Share control respects
the games header/safe area; browser export uses a dismissible result sheet.
Tests use isolated Chrome web/TG safe-area fixtures, not a physical Telegram phone.
Rollback frontend before backend; preserve quiz_guest/quiz_delivery documents,
existing attempts and invitation tokens. Safari v758 personal web link is retained.


2026-12-07 return promotion: a delivered nurture touch with explicit return policy
opens the existing offer checkout; no audio/video consumption is required. Only
verified paid nurture30 orders grant a cost-free consultation obligation and owner
notice, once per shared billing owner. Failed/repeated callbacks never add gifts.
The next member profile loads the latest published digest snapshot before ordinary
post-payment continuation; a failed render is not acknowledged as opened. Existing
material access and rescue remain unchanged; drafts start disabled, no history replay.

2026-12-07 app-v762: existing card entry renders server-granted card replacement
terms (1 RUB/30 days then 990 RUB/month). Uses the existing operation window,
member protection, native delivery and incomplete-change recovery. No new entry
or rescue target; normal bootstrap and session identity remain required. An expired
expected offer cannot silently become full-price. Payment URL only opens after
explicit confirmation and is restricted to HTTPS payform.ru. Visual isolated web
checks 320/390/1440 both themes; not a physical Telegram device test.


## app-v764 — пауза без повторов

POST freeze/winback, как card-change, идут только к подтверждённому primary: без повтора на резерве. Подтверждение паузы привязано к pause_revision из status; при 401 повтор сохраняет исходную revision. Загрузка, плеер и аварийная выдача не менялись.


## 2026-12-09 — персональные предложения возвращения

`return_offer` и `restore_offer` открывают только предложение из подписанной отслеживаемой ссылки `nt_`; без токена акция не выдаётся. Отменённая действующая подписка использует существующее восстановление с однократной скидкой; бывший участник — существующий персональный checkout. Неопределённый ответ скидки/доставки не повторяется. Аварийный адаптер обоих экранов обозначает персональное предложение, не выдаёт фильм.


## 2026-12-10 — app-v767: source-reset pause

A pause queued by our own media-element reset can arrive on the replacement
source listeners while paused=true and its play request is pending. Previously
that cleared wantsPlay and every watchdog, stranding otherwise playable reserve.
Consume only that expected reset pause; preserve the bounded recovery and resume
position, and retry the pending play when the new source becomes playable. An
explicit pause, subsequent native pause and autoplay denial still stop playback.
The standalone player and exact inline fallback are synchronized. No routing,
access, evidence threshold or extra rescue delivery is changed. Regression starts
with a progressed video at1188s, injects delayed reset pause, resumes beyond1190s
and verifies genuine/explicit pause plus bounded exhaustion. Rollback to15e6a17.


## 2026-12-10 — app-v768: consent window

Consent dialog is compact in both themes; close remains refusal to continue,
never consent. Film checks show a loading dialog immediately and retain retry
on network failure. The account prompt reuses its verified response rather than
requesting it twice, and checks visibility at 500ms after splash. No paid access,
film entitlement, routing, native navigation or rescue delivery rules changed.
Visual checks: isolated real CSS/renderer, 320/390/1440, light/dark.

## 2026-12-10 — app-v769: lean profile entry and dismiss controls

Profile-edit deep links defer the home feed until home opens. Access watch is
quiet while hidden, never overlaps, and aborts after 12s. Permission reads have
a 5s deadline including body parsing; failures preserve known permission.
No authentication, access enforcement, consent, media or rescue rules removed.
Dismiss buttons use centered SVG circles; original handlers retained.
Validation: 56 startup/rescue/profile/payment checks; isolated real renderers
at 390/1024/1440 in both themes.

## 2026-12-10 — app-v770: restore original consent wording

Restore original film consent labels (including permission statement, «Условия»,
«Разрешить и смотреть», «Не сейчас»); remove added heading. Consent text is
plain full-width text without checkbox/border. Data-only gate also has no heading.
Consent requests, refusal and close behavior, launch, routes and media unchanged.

## 2026-12-10 — app-v771: presentation only

Owner clarified scope: remove mailing wording from the film consent statement;
keep existing consent and messaging rules, requests, buttons and handlers.
No backend/bot changes. Legal policy work is reserved for the owner and lawyer.

## 2026-12-10 — app-v772: single dismiss control

Remove the film consent «Не сейчас» button at the owner’s request.
The existing close circle remains; accept/close handlers and backend rules unchanged.

## 2026-12-10 — app-v773: automatic theme and appearance settings

Resolve theme before first paint from existing manual preference, then Telegram
colorScheme in Telegram, otherwise device preference. Only explicit controls save
choices; auto follows host changes and foreground return. No network or startup
wait added. Home-screen instructions retain their temporary dark presentation.
Settings contain a scoped appearance selector; existing settings actions retained.
No consent, payment, player, access or rescue behavior changes.

## 2026-12-10 — app-v774: profile and directory visual review

Profile uses existing god-signs PNG attribute sprite. Premium glass pulse is CSS
opacity only, three cycles; hidden views pause and lite/reduced-motion disable it.
Directory has a search row, spaced section controls, compact previews and original
profile navigation/access. Full profiles retain complete text. Neutral close
controls and theme-aware PDF export sheet; checkout render spacing only.
No player, legal, billing or access logic changed.


## 2026-12-10 — app-v779: unknown access is not a guest

Protected routes that reach openPaywall before an identity-bound profile arrives
now show a bounded profile check/retry, not a purchase. Concurrent profile loads
share one in-flight request per identity; validated membership is assigned before
optional rendering. Invalid membership fields remain unknown. A late response
after close/account change cannot reopen the gate. Confirmed guests and paused
accounts retain existing server rules; no content authorization is bypassed.
Browser auth/me network/5xx errors preserve the saved token and show recovery;
only401 clears it. An expired saved session opens login instead of the guest film.
Successful login resets demo mode. Browser paywall offers the existing member login.
No new polling, payment requests, rescue sends, or changes to consent/player.
Tests cover slow/error/stale profiles, request sharing, render errors and browser
session recovery. Real CSS/markup inspected in both themes at320/390/768/1440,
web and TG safe-area simulation; native Back closes the recovery through the
existing layer dispatcher. Not a physical test of Maria's Android device.
Rollback: revert this frontend release to edb9586/app-v778. No data migration.


## app-v780: targeted access evidence
access-diagnostics.js is an independent inline script AFTER rescue and BEFORE SDK. No marker means no diagnostic requests or timers. ad_<capability> is normalized to an empty business/rescue route; it NEVER grants access. Browser access_probe is removed from the URL after capture. Marker expires in 72 hours; server permits 6 launches per case, client 32 events and 8 uploads per launch. No interval polling, startup awaits or external dependencies.

The admin-only report separates client claims from verified TG/VK/session identities. It records auth/profile/guest/paywall transitions, HTTP status, API host, observed ID and member/paused evidence. Session reasons include expired/revoked/invalid_signature. Raw signatures, tokens, URLs, contacts and error strings are never persisted. The entry session token remains only in current page memory for verifying rejection if normal auth has already removed localStorage. No access/payment/consent changes. Capability only allows bounded writes and is NOT proof of identity.

Admin: POST /access-diagnostics/cases {user_id}, GET /access-diagnostics/cases/{case_id}. For an unrecognized device, the initial personalized link is necessary; subsequent reloads in the same browser are captured until expiry. Old app builds, missing HTML or an unreachable collector cannot be diagnosed from absence of records alone.

2026-12-10 v781: stream tile images use native lazy loading and async decoding.
Previously a single image error set visibility:hidden permanently; a successful
later load did not reset it. One visible/online retry per element, capped at12
per page, restores visibility on load. One shared IntersectionObserver exists
only while failures are pending; no polling or image requests in hidden/offline
screens. Removed/replaced elements are discarded. Own static images get a fresh
retry URL; external signed URLs remain unchanged. Actual browser HTTP200 with
truncated PNG reproduces the old blank tile and the new successful decode;
permanent404/corrupt200 stop after two requests, title remains usable. Native
hidden-library test makes zero image requests until opened. Existing grouped
image fade is exercised. This does not establish why historical attempt
3643198d-016a-4a4c-b74e-2492515223f3 failed: retained ring has only boot; historical
HTTP200/hidden fact cannot distinguish an interrupted body, decoder failure or
page lifecycle. Current public PNG matches local bytes and all chunk CRCs.
No player/auth/rescue/consent behavior or server changes.

2026-12-10 v784: profile failure includes the existing anonymous launch attempt and distinct reserve readiness failures (HTTP/code, decode, unready, network, timeout), without URLs or identities in transport facts. No new request, timeout extension or readiness bypass. Known owned unsigned /media/cards image in the zoom view receives at most one alternate-node retry while visible/online; signed/external URLs are unchanged, terminal errors stay visible and the loading label resets on a new open. Reproduced failed first route/recovered second and permanent failures in actual browser. Historical image key identifies prologue-ares-plus-full.jpg; historical profile930971341 remains unconfirmed at network/proxy layer. Audio key identifies sales_p04_l01_lecture 10-minute preview, decoded MP3 48k stereo; client Selectel probes failed while Railway succeeded. No inferred codec corruption or unauthorized expansion of the non-RF media route. Checklist restores all-card styling with a bounded inner scroller and continuation peek, preserving next-step emphasis and reduced motion.

2026-12-10 v785: consent request has a hard15s deadline over session preparation and transport, with AbortController plus Promise.race. A wrapper ignoring abort cannot leave the modal indefinitely checking. Late auth cannot start a request; late results cannot continue film. No automatic replay of consent writes. A failed initial check replaces the disabled watch action with the existing manual retry action. The loading modal no longer marks gate ready; gate is marked only after a valid server choice state and actionable UI. Safe legal_check diagnostic includes anonymous attempt and timeout/request_failed only. Consent copy, versions, purposes and saving rules unchanged. Real inline script tested under stalled transport, late resolution, manual retry and close;16 error layouts and16 ordinary/data layouts light/dark320/390/768/1440. Telegram safe-area simulated, no physical iPhone test. Specific Instagram lead identity unknown; historical network cause unconfirmed.

2026-12-10 v786: owner explicitly requested a local public-film button after the
legal API still prevented a real lead from viewing the film. The film dialog
renders immediately without legal session/settings reads. Explicit click stores
a document-versioned local data choice per platform/account and continues the
public player synchronously; close never grants. Reload uses that local choice;
initializing the module alone never opens the film dialog. No paid access or
server messaging permission is inferred from local storage. Background sync
uses the existing idempotent data_only endpoint, only for the displayed data
purpose, no advertising or mailing opt-in. Pending sync retries on entry/online,
with a three-attempt page cap and no polling queue; no raw launch token stored.
Manual server consent settings remain authoritative; revoke waits for an
in-flight write and clears local permission. Storage failure keeps the choice
in this tab, so a later reload may ask again. Public film endpoints/player and
paid authorization unchanged. Inline and standalone legal implementation match.
74 Node checks, 16 real HTML/CSS browser states (both themes,320/390/768/1440,
web/TG-safe-area simulation), plus reload/account-switch in TG/VK/web. Blocking
API fixture confirms click continues; this is not a physical iPhone test or
a diagnosis of the historical network failure.


2026-12-11 — independent startup acknowledgement route (app787 / bot312)
Normal rescue still uses authenticated RF bot transport. A verified response now
returns a purpose-bound opaque HMAC capability for this attempt, valid for24h.
Railway /app-rescue-ack accepts only token, ready/closed and sequence, forwards
once to the HA-selected RF bot, and returns success only after durable RF commit.
No Telegram/VK identity, launch signature, profile, content URL, or user text is
sent through this relay. It neither creates attempts nor invokes delivery.
RF /content/app-rescue/ack preserves terminal sequence ordering and claimed
sending/handled outcomes. Replays are harmless; expired/forged tokens rejected.
Ready uses a single bounded relay fallback after1.5s or a direct transport error;
healthy ready sends no extra request. Closed starts both routes immediately with
keepalive, no preflight, SDK or module import. Eight relay calls/page maximum,
8s deadline, no stored capability, worker or new polling. A successful relay
stops remaining direct retries. Plain browser and unsigned launches unchanged.
Requires receipt of at least one authenticated response for this attempt; cannot
prove recovery when HTML/JS never executes, browser kills all work, or both routes
fail. TSPU/carrier blocking remains a hypothesis, not a confirmed diagnosis.
Bot312 must be on bothRF targets and Railway endpoint verified before app787.
Rollback app787 first; earlier clients ignore ack_token. No database migration.

2026-12-11 v788: APP_BUILD now derives its number from the early CLUB_BUILD_ID.
The prior v787 release retained v786 in player/profile/resource reports, so those
labels could not establish that a viewer ran cached code. Regression executes
both current and future build declarations; no startup, consent or playback
behavior changed.

2026-12-11 v789: native/manifest fallback passes its diagnostic callback to the
legacy player. Only the existing pair of advancing time samples sends one
recovered event to that original attempt; legacy diagnostics keep their own
lifecycle. loaded/play/seek jumps never resolve it, and disposal clears the
parent. No extra playback retries, source changes or consent changes.


2026-12-11 v795: portable web-session verification GET /auth/me now uses the
existing ready RF-node hedge (900ms or immediate network error), like bootstrap.
Only explicit X-Session-Token requests qualify: a host-only cookie must not race
against another origin's missing cookie. Both-failed paths preserve the saved
session and show the existing recovery UI; verified401 still expires it. The
session screen also has a15s whole-response abort deadline. No session creation,
logout, checkout or other write is hedged; no identity is relayed outside RF.

Video restored positions get the same8s initial budget as user seeks. If seeking
into at least3s of buffered data, native and MSE decoders receive the remainder
of the existing20s continuous source budget. This avoids tearing down a viable
buffered resume at4s (seen in production evidence); it does not treat buffering
as successful playback. Progress, explicit pause, hidden-page handling and hard
failure/fallback remain bounded. No extra source retries or healthy-path probes.
These are reproduced code defects, not proof of TSPU/VPN or Maria's root cause.

Owner follow-up: replace the recovery modal with a small nonblocking glass bar
above the measured bottom navigation (safe-area fallback when navigation is
hidden). Pending and successful checks remain silent. Only an exhausted access
request shows “Загрузка задерживается”; boot acknowledgement absence alone
never triggers this bar. Reload is explicit, close suppresses further bars for
this page and does not erase the session or open login. No automatic reload,
new polling or retry queue. Resize only repositions an already visible bar.


2026-12-11 v796: first-member guidance is one-shot per page, respects explicit
destinations and visible overlays, and only opens on the home view. Closing an
optional introduction request is immediate; late responses keep data without
reopening the UI. Payment status reads share one in-flight request and one
foreground timer; closed generations cannot show late success. Existing orders,
access, consent, public film, media and rescue delivery rules are unchanged.
Postpay glass sheet has a close control in every state, 16px action gaps and
accurate resume/introduction copy. Delayed confirmation does not ask for a new
payment. Unknown/error storage status cannot announce an outage; only a valid
explicit false may do so. Guest top digest notice no longer precedes film CTA.
58 regression checks; real-render browser fixtures for mobile/desktop, both
themes and TG safe-area simulation. No live purchase or physical-network claim.

2026-12-11 v797: pending join steps lead the introduction list and disappear
after existing completion facts. The existing onboarding video follows them;
its existing player reports95% progress once per page via introduction/complete
for a zero-reward custom step. No new playback source, timer, transport or
rescue adapter. Failed receipts stay silent and do not retry in a loop.
Introduction progress displays15–100%; reward/access rules are unchanged.
Orange join edge reuses approved neutral glass.64 regression checks passed;
real-render light/dark,320/390/768/1440,web/TG safe-area previews inspected.
Both live backend manifests return the existing262.44s clip and both storage
sources return206 with matching MP4 header/length; physical playback unverified.


2026-12-11 v803: native MEDIA_ERR_DECODE (3) in Auto uses the independently
encoded360 rendition once before repeating the same bitstream on another host.
Paused resume remains paused; position and the playback-authorized element are
preserved. Exhaustion stays bounded. WebKit with an actually corrupted test TS
reproduces old paused exhaustion; new rendition decodes and plays after click.
Current Viktor film segments decode, but the initial historical decoder cause
is unconfirmed. Restore timers subtract elapsed source time; the documented8s
resume budget and20s buffered grace are not restarted by metadata callbacks.
Checkout POSTs use a60s whole-response deadline instead of health-probe polling
which could cancel an otherwise viable request. Caller abort, stable order key,
425-only safe reserve replay and no ambiguous replay remain. No financial or
access rules changed. Andrew's original HTTP response was not retained: this
reproduced transport defect is not proof of his historical root cause.
Both inline modules match source. Checkout/player regressions and RF transport
checks pass;96 payment layouts and16 native recovered-player layouts inspected
in light/dark320/390/768/1440,web/TG-safe-area simulation. No physical-device claim.

Игры и квизы (v805): поздние ответы запуска, хода, восстановления и каталога привязаны к поколению экрана. Уход в другой раздел или возврат к категориям снимает игровой режим сразу; старый ответ не скрывает навигацию и не открывает финал/ошибку поверх следующего экрана. Запрос не повторяется и серверный результат не отменяется.

2026-12-13 v848. The card990 link opens regular card replacement and card30
requires the signed-in member's existing card30 grant (1 RUB for 30 days,
then 990 RUB monthly). Neither deep link grants a discount or starts a write.
The legacy card/karta routes still respect personal offers. If a member already
has a grant, the regular route offers to view it before confirmation. A missing
or unverified grant on card30 cannot start regular checkout or route to a
generic bot checkout. Web launches resume after session resolution. Keep the
existing primary-only write, explicit confirmation and target-aware rescue.

2026-12-23 v993 — On a film link without a local receipt, Telegram and VK
can recover the current document's data choice via the signed choices endpoint.
The status lookup starts alongside launch, is shared with the film gate and
has an 1800 ms deadline. A confirmed match is kept in page memory for the
same platform and account without replaying acceptance. Mailing eligibility
does not determine the film prompt. A missing, declined, mismatched or
unconfirmed choice still presents the local button. Existing local receipts
and unsigned web entry need no lookup. Explicit clicks continue immediately.

2026-12-23 v995 — Keep the signed profile bootstrap read recoverable after
a plain Error without a status or application code. One bounded retry after
900 ms, subject to visibility, connectivity and the original identity.
Fast network failure of the reserve readiness probe can use the same pinned
alias as a timeout, after verifying readiness and the saved sequence barrier.
Negative readiness, HTTP refusals and legacy visit writes are not replayed.
Rendering alone still cannot satisfy the startup watchdog.

## Сторис при медленном соединении

Без продвижения воспроизведения переключаем источник через 8 секунд. Если браузер
сообщает о поступлении данных, даём ещё 4 секунды один раз до следующего продвижения.
Поздний таймер предыдущего замера игнорируем. При паузе или скрытии откладываем
обработку ошибки до возобновления. Непросмотренную сторис не пропускаем.
В отчёте story_failure различает основной и резервный адреса, ожидание старта,
остановку, ошибку медиа и отказ play. HTTP 0 оставляем неизвестным статусом.
Проверки находятся в tests/story_playback.cjs и tests/client_diagnostics.cjs.

## 2026-12-29 · v1029 · Старт HLS и восстановление аудио

У первого запуска нативного HLS на iOS и macOS дробная позиция до
подтверждённого продвижения не отменяет ожидание загрузки первого сегмента.
Событие playing сохраняет исходные таймеры помощи и смены источника. Когда
уже есть данные для воспроизведения, даём до 2,5 с от первого playing на
этом адресе. Предел этой поправки от запуска источника составляет 8 с на
первом и 10,5 с на резервном. Существующее ожидание загружающегося последнего
источника до 20 с сохраняется. Пустой первый источник переключается через
4 с. Переход на качество 360, перемотка, возобновление с сохранённой
позиции и явный stallMs имеют собственные правила. Сигналом восстановления
остаётся продвижение позиции.

На Android при смене нативного декодера на HLS.js в начале просмотра
автоматический play выполняется обработчиком готового манифеста. Он проверяет
актуальность загрузки и намерение смотреть. Таймер резервного адреса запускается
сразу. Дополнительных запросов при обычном старте нет.

При ошибке 4 активной аудиозаписи основной плеер один раз повторно запрашивает
доступ к выбранному занятию с сохранением позиции. В фоне повтор не включает
звук и не открывает оплату. Повторный отказ оставляет ручную загрузку.
Проверки в native_start_grace.cjs, android_decoder.cjs и game_materials.cjs.

## 2026-12-30 · v1031 · Пауза при перемотке фильма в фоне на Android

Когда воспроизведение фильма уже подтверждено и одновременно выполнены три
условия — документ скрыт, элемент на паузе и нет намерения играть — код 4
нативного HLS фиксируем как milestone paused_native_error. Во время паузы
не расходуем попытки загрузки и не открываем инцидент остановки просмотра.
Один только признак paused не доказывает остановку по инициативе зрителя.

При возвращении без команды воспроизведения оставляем «Продолжить».
По запросу воспроизведения включаем HLS.js с сохранением позиции либо
пробуем следующий адрес при отсутствии декодера. Обновление просроченных
ссылок и срок ожидания резерва действуют как обычно. При активном просмотре
сбой регистрируется сразу. Проверки в tests/android_decoder.cjs.
