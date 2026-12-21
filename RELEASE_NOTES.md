# NAKSU Release Notes

## v0.9.4 — 2026-12-21

- Fix on-device report: missing LFM vision decoder external data and degenerate LFM text output. Require a primary external weight file per pinned graph, based on the exact upstream trees and config. Normalize virtual local paths and canonical pinned URLs consistently in the runtime cache and fetch. In-place repair refreshes the exact pinned manifest, validates existing untracked file lengths and can recover bytes from the matching legacy/canonical cache; download only missing/unverifiable files. No automatic downloads.
- Use the pinned WebGPU execution provider explicit FP32 MatMul accumulation for LFM text/vision; disable graph capture and ConstantFolding to reduce unnecessary memory pressure. Reverify both LFM models with the new inference profile marker (no model artifact/cache identity changes). This is a compatibility mitigation, not proof of correctness on a physical GPU; Qwen local dual-purpose fallback remains available.
- Model diagnostics expose package state/missing paths; repair-required packages fail readiness, rather than reporting a generic skip. Verify & activate after repair. Actual pinned upstream config/tokenizer/processor and runtime cache integration tested; full real-weight GPU inference requires target device.

## v0.9.3 — 2026-12-21

- Model verification: use model-card-style short sampling settings with a larger 128-token allowance; decode generated assistant output only. Verify on independent synthetic text or color fixtures, retry an empty/wrong answer once, retain activation gate on failure. Separate model load, inference and cache commit; persistent per-model diagnostic output is synthetic only. Technical failures, cancellation and timeout are reported.
- E2E first verifies complete but unactivated model packages; failed verification is FAIL instead of SKIP. Missing files and unsupported devices remain SKIP with specific reasons; no automatic download. Chat indicates Rules fallback if no ready local model. Model artifact/revision/cache identity, Local Vault and 7-day retention unchanged. Real on-device generation remains an acceptance requirement.

## v0.9.2 — 2026-12-21

- Synchronize the complete tested Local AI routing/validation bundle with production: local-ai, local-manager, strict-extraction, photo-log and local-diagnostics. The earlier deployed bundle lacked deviceProfile/inferRouted; startup now reports inconsistent AI assets, and memory defaults do not require the device-profile helper.
- Device E2E now includes synthetic text chat context and image chat recognition in addition to strict food/workout extraction. No model revisions, runtime-pack identities or athlete-data migrations changed. All static text assets are compared against the tested source before publishing.

## v0.9.1 — 2026-12-21

- Storage-upgrade resilience: wait for old tabs to release the versioned IndexedDB connection instead of immediately giving up. Close any obsolete connection returned after timeout and report initialization failures without logging personal data.
- Preserve the original vault and chat/cache schema; no new model downloads. Regression tests rerun.

## v0.9.0 — 2026-12-21

### Multimodal Chat and Conversation Memory
- Route normal chat through the local text model and attached images through the vision model, with Qwen local fallback. Bilingual conversational acknowledgement/clarification, bounded conversation context and deterministic safety/health guidance. Structured nutrition and workout extraction continue to require review; image-only workout duration requires explicit evidence confirmation.
- IndexedDB v2 isolates chat message metadata, image Blobs, conversations and user-confirmed memory from athlete logs. Seven-day rolling expiry on launch, foreground, send and periodic cleanup; expired/unverifiable legacy chat is not migrated. Confirmed preferences persist until deleted, athlete logs and model weights unchanged. New backups exclude chat and restores do not reintroduce old chat.
- Bounded 30-message pages, older/newer navigation, conversation selector, context budget, memory editing, model progress and Stop. Image Blob URLs replace persistent Base64 in athlete state. Extractive older-message digest expires alongside its source; no background AI summaries or automatic sensitive memory promotion.
- Local context budget uses selected tokenizer, reserved generation and processed vision input check. Explicit cloud opt-in continues to send only current message/photo, not history or athlete memory.
- Validation: syntax/release consistency and regression suites, mocked IndexedDB v1→v2 migration, TTL, image Blobs, session isolation and mocked Worker inference integration. Optional real-browser integration test supplied; browser executable unavailable in build workspace. Actual model generation, quality, speed, GPU memory, thermal and offline physical-device acceptance remain required. Browser cleanup runs only when app code has execution time.
- KB unchanged: 128 preparation-specific records, 46 editable templates and 11 explicitly referenced Thai example servings.

## v0.8.1 — 2026-12-20

- Added an executable, cache-only runtime smoke test in a dedicated worker: import actual pinned Transformers.js and ONNX Runtime factory modules; compile cached WASM with WebAssembly. Works without WebGPU and does not load model weights. Runtime readiness and real model inference are separate results.
- Runtime pack preparation supports cancellation; already validated files remain cached. Run all E2E tests reports explicit SKIP for incompatible GPU/missing model, rather than hiding diagnostics.
- Identical model and runtime artifact cache keys across v0.8.0 → v0.8.1; no migration, weight download or user-log schema change. KB remains 128 preparation-specific foods, 46 editable recipes, 11 explicitly labeled source servings.
- Real-device vision/text inference still requires compatible Android GPU; a runtime smoke PASS does not imply model inference PASS.

## v0.8.0 — 2026-12-20

### Local AI offline reliability and acceptance tests
- Fixed real Transformers.js 4.3.2 loader incompatibility: local-only mode now enables local models, disables remote access, and maps strictly pinned artifact paths to the existing vault. The previous false/true flags were rejected by the actual library before inference. No changes to model revisions, quantizations, weights, model-cache keys, or user vault.
- Explicit offline runtime pack (27.5 MB): pinned Transformers.js, ONNX Runtime factory and WASM with byte length and SHA-256 validation. Cached independently from the application shell; reuse across ordinary updates. Load from local bytes and use a single WASM thread. No CDN/model network fetch during ordinary local inference; missing runtime assets require explicit online preparation (or verify). Browser/OS can still evict storage.
- Model Manager checks GPU adapter and shader-f16, exposes runtime cache readiness, real device E2E tests, individual results, cancellation and copyable local reports. Food fixture is a real banana photo and explicit 100 g serving; workout fixture is a synthetic completed summary. LFM3 1.7B is text-only; its tests use explicit text observations. LFM3-VL 2B and Qwen3.5 0.8B test image extraction. Each uses Strict JSON → deterministic Nutrition KB or workout validation → isolated IndexedDB round-trip. No personal records or Gemini access in diagnostics.
- AI Photo Log now offers a text-only alternative for explicit food/workout notes, using the selected text model. Existing safety checks, strict validation and confirmation before saving are retained. Local inference timeout extended to 10 minutes for slower mobile devices; one model/worker at a time.
- Nutrition catalog prompt now uses English with English/no text context and Thai with Thai notes. KB remains 128 preparation-specific foods, 46 editable recipes, 11 explicitly labeled source servings.

### Validation and remaining acceptance
- Actual pinned Transformers.js package and all three pinned model configuration/tokenizer/processor assets verified using cache-only integration with no model weights. Previous loader failure reproduced, corrected loader passes. Automated regression covers mocked inference, strict extraction, safety, model cache/queue preservation, IndexedDB persistence and offline shell updates.
- No real full ONNX model inference PASS is claimed: test browser has no compatible WebGPU adapter/shader-f16. Run E2E on Galaxy S24 Ultra/Tab S9 after preparation and app update with Wi-Fi/mobile data disconnected. Actual inference accuracy, performance and memory feasibility require physical-device acceptance.
- Fixture attribution: [Banana-Single.jpg](https://commons.wikimedia.org/wiki/File:Banana-Single.jpg), Evan-Amos, Wikimedia Commons, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); scaled for test input. Workout screenshot authored for this test.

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
