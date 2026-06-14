# LoveAssist AI — PRD

## Original problem statement
Repo: https://github.com/anifest09/loveassist.git
Apply code-review fixes, fix the LLM budget error, make translate work, make the app secure,
then add a two-tier membership model:
- **Premium $5/mo**: AI dating chat assistant (Smart Replies, First Message, Screenshot, Conversation Fixer, Flirty Mode, Relationship Advice)
- **Exclusive $7.60/mo**: Everything in Premium PLUS Instagram Story Reply Assistant + TikTok/Instagram Smart Comment Maker + Exclusive AI tone mode

Don't change colors/design theme. Existing $7.60 users auto-map to Exclusive.

## Architecture
- **Backend:** FastAPI (Python 3.11) + Motor (MongoDB async). Runs on `:8001`, prefix `/api`.
- **Frontend:** Expo React Native (TS) using Expo Router. `app/` directory file-based routing.
- **LLM:** `emergentintegrations` + Emergent Universal Key with multi-provider fallback (Claude → Gemini → OpenAI).
- **Auth:** Emergent Google OAuth + Apple Sign-In + guarded dev-login.
- **Payments:** Razorpay + PayPal (both have simulated/sandbox fallback when keys are placeholders).

## What's been implemented
### Round 1–2 (security & resilience)
- Multi-LLM fallback chain (transparent retry on budget/quota/rate errors)
- Hide raw LLM errors from clients (generic `AI_UNAVAILABLE` 503)
- Apple-auth `decoded` initialised, `SAFETY_BLOCK_TOKEN` to env
- Empty `catch {}` blocks → `console.debug` everywhere
- Stable React keys (`suggest`, `first-message`, `history`, `onboarding`, `screenshot`, `premium`)
- Cleaned up `login.tsx` (removed 880 lines of accidentally-pasted agent conversation)
- Rewrote `api.ts` (removed duplicate object from a previous broken edit)
- `+html.tsx` XSS hardening (static const + lint suppression)
- Guarded `/api/auth/dev-login` behind `ALLOW_DEV_LOGIN=1`
- Razorpay simulated-mode parity with PayPal

### Round 3 (two-tier paywall)
- **Backend**: `PLAN_PRICES`, `_resolve_tier`, tier-aware `activate_premium_for`, `require_exclusive_tier` helper, legacy-default tier on `get_subscription`, plan-aware Razorpay/PayPal endpoints, updated `/payments/pricing` (with `plans.premium` + `plans.exclusive`)
- **New endpoints**:
  - `POST /api/ai/conversation-fixer` (Premium-tier OK, also OK for trial/Exclusive)
  - `POST /api/ai/ig-story-reply` (Exclusive-only or trial — image_base64 OR caption)
  - `POST /api/ai/social-comment` (Exclusive-only — accepts URL, caption, screenshot; 5 styles: funny/flirty/viral/supportive/genz)
- **Frontend**:
  - `auth-context`: new `isExclusive` boolean
  - `api.ts`: `conversationFixer`, `igStoryReply`, `socialComment` + plan-aware payment methods
  - `(tabs)/premium.tsx`: two-card plan picker injected above price row, all CTAs honor `selectedPlan`. Theme/colors unchanged (matches existing dark/violet sheet).
  - 3 new screens: `app/conversation-fixer.tsx`, `app/ig-story.tsx`, `app/social-comment.tsx` — built with existing `ModeSelector`, `SuggestionCard`, `SafetyNotice` so they match the rest of the app pixel-for-pixel.
  - Home tab: new "EXCLUSIVE TOOLS" section with two cards (IG Story + Smart Comment).

## Verified (testing agent + manual)
- 14/14 round-3 payments+translate tests ✅
- 10/10 round-3 supplement tests (LLM fallback, leakage sweep, logout) ✅
- 18/18 new two-tier tests (pricing, tier persistence, plan-aware payments, Exclusive gating) ✅
- Total: **42/42 in-scope backend tests pass**
- Manual: Premium-tier paid user is correctly blocked from `ig-story-reply` and `social-comment` with `EXCLUSIVE_REQUIRED` while keeping access to `conversation-fixer` and `translate`.

## Next action items
- Connect real Razorpay & PayPal keys for live payments (currently sandbox/simulated)
- Refactor long components (`premium.tsx`, `first-message.tsx`, `admin.tsx`, `profile.tsx`) when time permits — non-blocking
- Consider pre-commit hook that rejects files containing `^Failed to execute|^Browse$|^Think$` prose (caught the `login.tsx` corruption pattern)

## Future / Backlog
- P0: Stripe for international cards
- P1: Push notifications for day-5/6 trial re-engagement
- P1: Onboarding analytics funnel + A/B test mode descriptions
- P2: TikTok/Instagram link OG-meta scraper is best-effort; consider Apify/oEmbed for more reliable extraction
- P2: Admin tab to manage tier changes / refunds

## Test credentials
See `/app/memory/test_credentials.md`.
