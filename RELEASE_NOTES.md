# NAKSU Release Notes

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
