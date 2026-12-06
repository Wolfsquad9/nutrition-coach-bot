# FitPlan December 2026 Checkpoint Audit

**Audit date:** 2026-12-02
**Branch:** `work/checkpoint-uiux-20261202`
**Baseline commit:** `606ca9d468755af54cc35d6a46d29bce9c7dac02`
**Scope:** code/test audit, local-loopback authenticated UI verification, current canonical documents, and a narrow progress upsert correction.

## Executive summary

FitPlan is a coach-operated, role-protected application with implemented athlete, nutrition, training, check-in, review, shared-plan, and progress workflows. The branch is exactly at `origin/main` at the Gotham merge commit. The historical nutrition audit is substantially stale: the current domain engine, snapshot adapter, and tests implement many of the recommended canonicalizations. One priority data-integrity defect remained confirmed and has now been corrected: same-day partial progress entries could erase existing measurements. The fix preserves omitted fields, requires explicit `null` to clear, and prevents a late save response from updating a changed athlete view.

## Evidence classes

- **Verified in code/tests:** implementation and unit/snapshot evidence.
- **Verified in CI:** prior recorded CI evidence is historical only unless rerun in this checkpoint.
- **Verified in authenticated browser:** local-loopback login and coach routes described below.
- **Reported by product owner:** the review of the Gotham overall experience.
- **Not verified:** production data, athlete login, and production browser workflows.

## Severity definitions

- **P0:** safety, authorization breach, data loss, or materially incorrect nutrition output.
- **P1:** core workflow failure, serious data-integrity problem, or substantial UX friction.
- **P2:** meaningful usability, accessibility, or maintainability problem.
- **P3:** polish or low-impact cleanup.

## 1. Current product capability map

**Demonstrably implemented**

- Coach role resolution and protected coach routes.
- Athlete/client creation and profile management.
- Athlete selector and athlete-workspace navigation.
- Nutrition target calculation, draft generation, review, locking, and athlete consumption.
- Ingredient restrictions and eligibility safety.
- Meal completion persistence scoped to plan version.
- Training assignment and session logging.
- Check-in submission, review, alerts, and canonical adherence calculations.
- Progress entries in Supabase.
- Shared plan links and review queue.

**Implemented but not fully verified**

- Coach-to-athlete lock and consumption round trip against authenticated data.
- Every responsive workflow and athlete-facing route.
- Share-link exposure and hosted RLS behavior.
- Migration ordering across hosted environments.

**Aspirational**

- Independent-coach tenancy and billing.
- Performance-aware training/nutrition coupling.
- Competition readiness.
- Adaptive coaching based on sufficiently large evidence windows.

**Explicitly out of scope**

- Athlete editing of locked plans.
- Synthetic metrics presented as real data.
- Production mutations or hosted migrations.
- New product features beyond the confirmed progress correction.

## 2. Coach workflow findings

### Command Center

- **Entry:** `/` or `/overview`.
- **Data:** coach dashboard hooks/client context.
- **State:** selected athlete is persisted in application layout state.
- **Tests:** Command Center, app-layout, and athlete-workspace unit coverage exists.
- **Authenticated evidence:** inspected at 1440x900 and 390x844 on an authenticated local coach account.
- **Finding P2:** with no athlete, the dashboard accurately presents empty state but uses the same dense priority/work-area structure for a first-run coach. The primary recovery is clear (`Manage athletes`).

### Athlete profile and workspace

- **Entry:** `/athletes`, `/clients/:clientId`.
- **Data:** `clients` and coach ownership policies.
- **Authenticated evidence:** created a local athlete record and inspected profile at 1440x900 and 390x844.
- **Finding P2:** the 390px header truncates the athlete name and the profile remains dense. The mobile bottom work areas are clear, but the top controls are crowded with attention and logout actions.

### Nutrition, training, check-ins, review

Routes:

- `/clients/:clientId/nutrition`
- `/clients/:clientId/training`
- `/clients/:clientId/checkin`
- `/clients/:clientId/review`
- `/review`
- `/clients/:clientId/ingredients`

These paths exist and have component/service tests, but this checkpoint did not obtain realistic generation/lock data for every route. They remain source-verified, not fully browser-verified.

## 3. Athlete workflow findings

Routes:

- `/my-plan`
- `/train`
- `/checkin`
- `/progress`
- `/alerts`
- `/messages`

Athlete routes are protected and depend on the authenticated `clientId` or DB role resolution. The local browser session did not obtain an athlete-role account, so these routes are **not claimed authenticated-verified**.

## 4. Confirmed progress defect and correction

**Severity:** P1

**Evidence before correction**

- `src/services/progress/index.ts` converted omitted `weight`, `bodyFat`, `nutritionAdherence`, and `notes` into explicit `null` before upsert.
- `src/components/ProgressTracker.tsx` sent omitted values as `null`.
- Adding only body fat for an existing `(client_id, recorded_on)` row could therefore erase stored weight and other omitted fields.
- A save completing after athlete selection changed could update the new athlete's view or emit success for the wrong context.

**Correction**

- Omitted fields are now merged with the existing row.
- Explicit `null` remains the clearing API for future callers.
- The UI submits `undefined` for untouched fields.
- Optimistic replacement is removed; success is displayed only after Supabase persistence succeeds.
- Save controls are disabled while saving.
- Late responses are discarded if `activeClientIdRef` no longer matches the save's client.

**Regression coverage:** `src/services/progress/progress.test.ts` adds partial merge and explicit-clear cases.

**Browser validation:** authenticated coach/athlete context, 80.5 kg entered first, then 18.2% body fat on the same date. The resulting record preserved 80.5 kg and body fat together.

## 5. Architecture and data-flow findings

- **Nutrition:** the canonical implementation is `src/domain/nutrition/engine.ts`; the former target helpers in `src/utils/calculations.ts` are removed.
- **Snapshot:** real metrics and hydration are now carried into the snapshot and map back to weekly totals correctly.
- **Active generation:** `src/services/recipe/mealPlanGenerator.ts` uses a fixed 4-meal type set and does not vary meal count from `mealsPerDay`. This remains a P2 core-domain mismatch.
- **Progress:** fetch/save is scoped by `client_id`; RLS remains enabled.
- **Asynchronous progress:** load fetches are cancelled on client changes; save responses now also have a stale-client guard.
- **Lint:** two existing hook-dependency warnings remain in nutrition and athlete meal-completion components; no lint errors.
- **Bundle:** production build succeeds but emits a 1,003.64 KB main bundle warning.

## 6. Security and persistence findings

- Authentication role resolution is DB-sourced rather than JWT role claims.
- Progress RLS policies are scoped to coach ownership or athlete `user_profile_id`.
- Progress updates are restricted to `created_by = auth.uid()`.
- No RLS weakening or hosted production mutation was performed.
- Local Supabase auth endpoint was used only on loopback. Local test coach and athlete records were created.
- `e2e_force_delete_test_user` remains test-only and guarded by test-email patterns.
- Remaining RLS uncertainty should be resolved with local RLS integration tests rather than policy broadening.

## 7. Historical nutrition audit F1-F24 disposition

The original audit is preserved at `NUTRITION_ENGINE_AUDIT.md`. Its disposition is reconciled against the current branch, not rewritten.

| Finding | Disposition | Current evidence |
|---|---|---|
| F1 two meal-plan pipelines | Stale/no longer applicable | No active nutrition call imports the historical meal generator; canonical engine and recipe path are active. |
| F2 calculateMacros name collision | Resolved with evidence | Nutrition target helpers were removed from `utils/calculations.ts`; canonical engine owns calculations. |
| F3 snapshot metrics zeroed | Resolved with evidence | Snapshot lock prefers `clientMetricsRef.current`; snapshot adapter carries real metrics and tests cover fidelity. |
| F4 ingredient calories vs 4-4-9 | Resolved with evidence | Snapshot and runtime tests assert canonical 4-4-9 derived calories instead of stored divergent values. |
| F5 mixed Atwater in role classifier | Resolved with evidence | Canonical macro-derived calories are used in aggregation and snapshot tests. |
| F6 legacy fourth rounding/recompute | Resolved with evidence | Recipe path uses canonical aggregation and phase 10 rounding tests protect round-once behavior. |
| F7 snapshot weekly totals wrong | Resolved with evidence | `mapSnapshotToWeeklyPlan` computes 7x target and sum-of-days total with dedicated tests. |
| F8 hydration dropped | Resolved with evidence | `mapWeeklyMealPlanToSnapshot` carries `metrics.waterLiters` into per-day hydration. |
| F9 grocery estimated cost zero | Partially resolved | Snapshot supports optional `estimatedCost`, but live grocery builders do not clearly populate it; UI legitimately shows no price because cost is unavailable. |
| F10 duplicate metrics calculator | Stale/no longer applicable | Canonical engine is the target source; duplicate historical calculator is not current source. |
| F11 display rederived variance | Resolved with evidence | Snapshot maps canonical variance and runtime tests enforce aggregate closure. |
| F12 duplicate tolerance constants | Partially resolved | Recipe tolerance remains local, while canonical engine owns target closure; no demonstrated drift test yet. |
| F13 fiber dropped into macroTargets | Resolved with evidence | Canonical metrics carry fiber and snapshot tests cover fiber closure. |
| F14 kcal invariant not enforced | Resolved with evidence | Canonical `caloriesFromMacros`/`sumMacros` and extensive engine/runtime tests enforce 4-4-9 closure. |
| F15 negative carbs/extreme targets | Resolved with evidence | Engine flags infeasible targets and clamps to zero carbs; 69 engine tests plus feasibility suites cover extremes. |
| F16 water/fiber indirection | Resolved with evidence | Canonical profile result includes fiber and water; snapshot adapter carries both. |
| F17 fiber and carbs exceed | Resolved with evidence | Fiber is a subset of carbohydrate and is capped below available carbs in canonical tests. |
| F18 nondeterminism in generator | Resolved with evidence | Seed-threading and regeneration tests pass. |
| F19 signed-target sign asymmetry | Resolved with evidence | Engine preserves negative loss and positive gain signs and tests explicit signed behavior. |
| F20 payload/snapshot divergence | Partially resolved | Snapshot and payload both persist generated plans, but no explicit payload-vs-snapshot equality test is known in this audit. |
| F21 AI plan separate from canonical engine | Not reproduced in active lock | Edge function exists and is separate, but no active call/lifecycle evidence connects it to nutrition snapshot/lock. |
| F22 mealsPerDay ignored | Confirmed current defect | Recipe generator still creates exactly breakfast/lunch/dinner/snack; no `mealsPerDay` branching was found. Severity P2. |
| F23 red flag/target bounds mismatch | Partially resolved | Schema permits +/-1.5, red flags warns over 1, and canonical feasibility handles extremes; policy mismatch remains but is not silently producing negative macros. |
| F24 units lack runtime proof | Resolved with evidence | Canonical validation rejects invalid/non-finite nutrition input; unit tests cover validation boundaries. |

## 8. Other confirmed defects

- **P2 — mealsPerDay mismatch:** profile values 3/5/6 do not control active recipe generation; the generated plan always contains four meal types. Relevant source: `src/services/recipe/mealPlanGenerator.ts:25-40`. Narrow correction: thread a canonical meal-count policy through the active generator and update macro split/daily UI tests.
- **P2 — lint hook dependencies:** `NutritionTabContent.tsx:132` and `ClientMyPlanPage.tsx:121` have missing-hook-dependency warnings. User impact is limited but should be corrected by a narrow effect dependency review.
- **P2 — main bundle:** build emits a large 1,003.64 KB index chunk. Route-level code splitting is the narrowest safe direction, but no user-visible failure was reproduced.

## 9. UX/accessibility findings

### Authenticated routes and viewports

| Route | Viewport | Evidence |
|---|---|---|
| `/` `/overview` | 1440x900 | Authenticated local coach; empty-athlete Command Center inspected |
| `/athletes` `/clients/:id` | 1440x900 | Local coach; athlete creation and profile inspected |
| `/clients/:id/progress` | 1440x900 | Authenticated local coach; add-entry workflow inspected |
| `/clients/:id/progress` | 1024x768 | Authenticated local coach; sidebar and progress layout inspected |
| `/clients/:id/progress` | 390x844 | Authenticated local coach; mobile bottom nav and progress layout inspected |

The following routes were not authenticated-browser-inspected: coach nutrition, training, check-in, review, athlete Today, athlete training, athlete check-in, athlete progress, alerts, and messages.

### Coach findings

- **P2 — athlete name truncation at 390px:** long names are shortened in the header, but the context line remains visible below. Retain enough text for disambiguation.
- **P2 — top-mobile control density:** attention and logout share the first row with a truncated name; this is usable but crowded.
- **P2 — progress mobile primary action:** `Add entry` spans width and appears in the thumb-reachable lower task area, clear and usable.
- **P2 — progress date/history hierarchy:** at 390px, the content is readable and does not horizontally overflow, but the chart section consumes substantial vertical space before history.

### Athlete findings

No authenticated athlete route was inspected; no athlete UX defect is claimed as confirmed.

## 10. Tests and validation

- `npm ci`: dependencies restored successfully.
- `npm run test:unit`: 104 test files, 1143 tests passed.
- `npm run test:snapshot`: passed.
- `npm run typecheck`: passed.
- `npm run typecheck:e2e`: passed.
- `npm run lint`: passed with 2 hook-dependency warnings and 0 errors.
- `npm run build`: passed; large-chunk warning.
- `git diff --check`: passed.
- Focused progress tests: 1 file, 13 tests passed.
- Authenticated local-browser partial save: verified weight preservation across same-date body-fat entry.

## 11. Unverified areas and limitations

- Athlete-role browser routes.
- Coach nutrition generation/lock/athlete consumption round trip.
- Production RLS behavior and hosted migrations.
- 1024x768 browser verification for all required surfaces.
- Share-link exposure and unguessability.
- Cross-athlete save-race browser test.

## 12. Prioritized remediation plan

1. **P1:** complete local RLS and progress race coverage, including two-athlete switching.
2. **P2:** thread `mealsPerDay` through active meal generation and test 3/5/6 meal profiles.
3. **P2:** run authenticated athlete and coach workflow/browser validation across 1440x900, 1024x768, and 390x844.
4. **P2:** reduce mobile header/control density and inspect athlete routes.
5. **P2:** resolve the two hook-dependency warnings.
6. **P2:** establish cost/hydration/grocery source policy if grocery cost is user-facing.
7. **P3:** route-split large bundles and remeasure chunk sizes.
8. **Discovery-gated:** tenancy/multi-coach and training-nutrition hypothesis work remains behind P2/P3 roadmap prerequisites.
