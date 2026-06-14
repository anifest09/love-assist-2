# LoveAssist AI — PRD

## Original problem statement
Repo: https://github.com/anifest09/loveassist.git
Apply the supplied code-review fixes, fix the LLM budget error, make translate work,
and make the app more secure.

## Architecture
- **Backend:** FastAPI (Python 3.11) + Motor (MongoDB async). Runs on `:8001`, prefix `/api`.
- **Frontend:** Expo React Native (TS) using Expo Router. `app/` directory file-based routing.
- **LLM:** `emergentintegrations` library + Emergent Universal Key, multi-provider fallback.
- **Auth:** Emergent Google OAuth + Apple Sign-In (JWT verified against Apple JWKS).
- **Payments:** Razorpay + PayPal (both have simulated/sandbox fallback when keys are placeholders).

## What's been implemented (this iteration)
**Security & reliability**
- ✅ `SAFETY_BLOCK_TOKEN` moved to env var (was hard-coded constant)
- ✅ `decoded` initialized at top of `_verify_apple_identity_token` (no more “possibly undefined” path)
- ✅ All AI endpoints now return generic 503 + `AI_UNAVAILABLE` code instead of leaking raw provider exception text (e.g. budget-exceeded messages)
- ✅ Dev-login endpoint `/api/auth/dev-login` guarded behind `ALLOW_DEV_LOGIN=1` (returns 404 otherwise)
- ✅ `+html.tsx` `dangerouslySetInnerHTML` documented as static constant with lint suppression and clear "no user input" comment

**LLM resilience (root cause of budget error)**
- ✅ `call_llm_with_fallback` iterates Claude Sonnet → Claude Haiku → Gemini 2.5 Flash → Gemini 2.5 Pro → GPT-4o-mini → GPT-4o, transparently retrying on budget/quota/rate-limit failures
- ✅ Backwards-compatible: `call_claude` still exists as a thin wrapper

**Bug fixes**
- ✅ Stable React keys for: `app/suggest.tsx`, `app/first-message.tsx`, `app/(tabs)/history.tsx`, `app/onboarding.tsx`
- ✅ Razorpay create-link now mirrors PayPal's simulated-mode behaviour (returns `sim_rzp_*` ref instead of 503 when keys are placeholders)

## Verified working
- Translate endpoint: `POST /api/ai/translate` — returns proper Korean/Chinese/etc. translations after trial start
- AI suggestions, first-message, screenshot, bio-opener: all functional
- 14/14 round-3 (payments + translate + safety) pytest suite passing
- 52/54 total pytest suite passing (2 stale tests on pre-existing "no auto-trial" product change)

## Next action items
- (Optional) Refactor long components (`premium.tsx` 423 LOC, `first-message.tsx` 404 LOC, `admin.tsx` 330 LOC) into sub-components — non-blocking, code-quality only
- (Optional) Refactor `admin_stats`, `_verify_apple_identity_token`, `auth_apple` Python functions into smaller helpers — non-blocking
- Connect live Razorpay & PayPal keys for production
- Add CI to run `pytest` on every PR

## Future / Backlog
- P0: Stripe integration for international cards
- P1: Push notifications for engagement (re-engage trial users on day 5/6)
- P1: Onboarding analytics funnel
- P2: A/B test mode descriptions to optimise paid conversion

## Test credentials
See `/app/memory/test_credentials.md`.
