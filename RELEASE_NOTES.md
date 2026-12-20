# NAKSU Release Notes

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
