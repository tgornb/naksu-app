# NAKSU Release Notes

## v0.7.0 — 2026-12-20

### Persistent AI Model Lifecycle Management
- Model packages are identified by exact repository, immutable revision and canonical quantization, independently of app/runtime version. New packages use stable artifact cache keys; original v0.5/v0.6 packages are adopted in place with no weight copies or automatic deletions.
- An IndexedDB model registry records derived artifact, cache, compatibility and verification state. Cache Storage remains authoritative, so a missing/unavailable registry does not hide models. Existing health vault and AI preferences remain unchanged.
- Same-runtime v0.6 Ready models with a valid complete pinned journal and original installation marker retain Ready; older runtime-only packages without a journal are offered local verification, not assumed compatible. A runtime change keeps cached weights and requires a fresh device compatibility check; a different revision/quantization cannot reuse an incompatible marker.
- Verification records bind artifact + runtime + file inventory. Complete pinned journals and cached length tags are checked; invalid journals, absent files and stale markers are not accepted as Ready. New Verify & activate runs local synthetic vision/text inference before committing the marker. Repair resumes only missing manifest-tagged files; legacy untagged files may need re-verification or targeted replacement.
- Preserve active and queued download journals across app updates, including old background completion events; automatic activation attempts the next already-consented background job when possible. Explicit update refreshes queue state before checking for active tasks.
- Existing verified model selections stay active until a different candidate is verified. Restore previous verified text/vision selection from Model Manager; new revisions must be added under distinct reviewed catalog IDs, with original IDs retained. There is no new model revision or runtime in this release; cross-runtime rollback is not automatic.
- Model Manager displays persistent-storage grant status and a request control. Browser/OS eviction, user deletion, device failure, or moving to another origin/profile may still require a download. No weight file or user record is pushed to GitHub.

### Migration and validation
- Upgrade in place from v0.6.0 on the same GitHub Pages origin and browser profile; model revisions, quantizations and Transformers.js 4.3.2 remain unchanged. Nutrition catalog remains 128 preparation-specific foods, 46 editable recipes, 11 explicitly labeled example servings.
- Mocked upgrade tests cover three cached Ready models, zero weight copies, IndexedDB registry, runtime version re-verification, revision and quantization mismatch, damaged markers/journals, missing-file recovery, persistent-storage outcomes, active/queued legacy background jobs, and scope isolation. Worker orchestration tests confirm failed local self-tests cannot commit Ready and missing cache blocks inference. Existing regression suites and release parity checks retained.
- Real S24 Ultra/Tab S9 multi-GB model downloads, device inference, and offline upgrade require physical-device acceptance; checks are manifest/length and runtime self-test based, not cryptographic full-weight audits. Initial runtime CDN assets may require internet. Legacy unjournaled packages may need a one-time local device verification.

## v0.6.0 — 2026-12-20

### Added
- Browser-managed Background Fetch for supported Android Chrome/PWA installations. The browser owns long-running public model file transfers, including while the screen is off where Android permits.
- Persistent sequential FIFO Download Queue for LFM3-VL 2B, LFM3 1.7B and Qwen3.5 0.8B, with Queue all missing models, queue order, pause/remove, and resume. Service worker attempts the next consented background job after the current one finishes or fails; foreground jobs wait until the app returns.
- Download only pinned model revisions and approved artifact/quantization paths from the Hugging Face file manifest. Stream to the existing model cache and verify exact downloaded file lengths; never accumulate entire model weights in app memory. Preserve completed files on interruption.
- Separate transfer state (queued, downloading, saving, paused, files ready) from GPU verification; Verify & activate initializes a complete model locally and only then marks it available. Optional explicitly initiated foreground runtime repair.
- Runtime/service worker protocol handshake prevents background fetch from starting with the old worker. Update and reset paths guard against active model jobs.

### Migration and limitations
- Existing installed-model cache keys, v0.5.0 nutrition data (128 preparation-specific foods, 46 editable recipes, 11 explicitly labeled source examples), settings and health vault remain intact. No bundled model weights or credentials.
- Background Fetch is experimental and varies by Android browser/OS, CORS, quota and battery/storage policies. In-app fallback does not promise screen-off execution. Completed files are reusable; incomplete files may need to restart. Browser download staging may need extra disk space. Initial runtime verification may still require internet for pinned runtime assets.
- Real Android screen-off, multi-GB downloads and device inference remain to be tested on S24 Ultra and Tab S9.

### Validation
- Regression tests, mocked Background Fetch success/failure/abort, queue dispatch and completed-file preservation, strict pinned artifact filtering, file-length checks, version/asset/release-note parity.

## v0.5.0 — 2026-12-20

### Added
- Offline Thai nutrition catalog, with 128 preparation-specific USDA SR Legacy food records, 46 editable everyday/Thai meal starting recipes, and 11 explicitly labeled Department of Health example servings. Search by Thai or English name; group foods by category.
- Editable recipe portions in grams, including cooking oil, sauces and pre-cooking dry weights. Users review and confirm portions before Rules Engine calculates and saves.
- Local AI and Gemini share a strict dish-template extraction schema. Models return a known template ID, never macro totals. Recognized exact Thai/English dish names can open a recipe without AI.
- Thai Department of Health nutrition signage examples have their original serving basis; not generic restaurant averages. USDA FDC links and recipe version are retained in record provenance.
- Current installed app version in the header and Settings; check for updates at launch, when online/foregrounded, periodically, and on demand.
- Versioned precaching, fresh version metadata with offline fallback, update-ready notice and explicit reload when drafts/tasks are closed. Previous shell cache retained for open tabs; runtime and local vault not purged.
- Version parity and release-note validation script; release notes bundled in deployment and available from Settings.

### Changed / safety
- Recipes are authored editable estimates, not standardized Thai laboratory measurements. Preparation-specific weights, proxies, omissions and source-serving caveats are surfaced. No new calorie targets or automated dietary restriction.
- No raw Thai Food Composition Database redistribution; its terms restrict reuse. Public-domain USDA facts and a limited set of published Thai public-health examples are used instead.
- Upgrade from v0.4.0 (legacy service worker) activates the new worker automatically; reopen or refresh once. Later versions use the update prompt.
- Existing logs, model downloads and IndexedDB schema remain unchanged. No API keys or personal records included in the public deployment.

### Validation
- Existing regression tests, expanded nutrition/strict-extraction tests, mocked service-worker cache/update tests, static release validation and JavaScript syntax checks.
- On-device accuracy and throughput of LFM/Qwen models, physical Android offline behavior, and true meal recipe portions require device/field testing.

## v0.4.0 — 2026-12-20
- Strict AI extraction, deterministic Nutrition KB calculations, review-before-save and PRD safety guardrails for Local AI and Gemini.
