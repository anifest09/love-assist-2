"""Round-4 two-tier (Premium $5 + Exclusive $7.60) backend tests."""
import re
import uuid
import pytest
import requests
from conftest import BASE_URL


def _dev_login(email_prefix="TEST_tier"):
    email = f"{email_prefix}_{uuid.uuid4().hex[:8]}@loveassist.ai"
    r = requests.post(f"{BASE_URL}/api/auth/dev-login",
                      json={"name": "TEST User", "email": email}, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()["session_token"], email


def _hdrs(token):
    return {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}


# ---------------- Pricing ----------------
class TestPricing:
    def test_pricing_shape(self):
        r = requests.get(f"{BASE_URL}/api/payments/pricing", timeout=15)
        assert r.status_code == 200
        d = r.json()
        # Backwards compat
        assert d["price"] == 7.6
        assert d["plan"] == "monthly_premium"
        assert d["trial_days"] == 7
        # New plans
        assert "plans" in d
        prem = d["plans"]["premium"]
        excl = d["plans"]["exclusive"]
        assert prem["price"] == 5.0
        assert excl["price"] == 7.6
        assert isinstance(prem["features"], list) and len(prem["features"]) >= 3
        assert isinstance(excl["features"], list) and len(excl["features"]) >= 3


# ---------------- Razorpay tier-aware ----------------
class TestRazorpay:
    def test_create_link_premium(self):
        token, _ = _dev_login()
        r = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                          json={"plan": "premium"}, headers=_hdrs(token), timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["simulated"] is True
        assert d["amount_usd"] == 5.0
        assert d["tier"] == "premium"
        assert re.match(r"^sim_rzp_[0-9a-f]+$", d["payment_link_id"]), d["payment_link_id"]

    def test_create_link_exclusive(self):
        token, _ = _dev_login()
        r = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                          json={"plan": "exclusive"}, headers=_hdrs(token), timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["amount_usd"] == 7.6
        assert d["tier"] == "exclusive"

    def test_create_link_legacy_monthly_premium(self):
        token, _ = _dev_login()
        r = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                          json={"plan": "monthly_premium"}, headers=_hdrs(token), timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["amount_usd"] == 7.6
        assert d["tier"] == "exclusive"

    def test_verify_activates_premium_tier(self):
        token, _ = _dev_login()
        c = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                          json={"plan": "premium"}, headers=_hdrs(token), timeout=20).json()
        link_id = c["payment_link_id"]
        v = requests.post(f"{BASE_URL}/api/payments/razorpay/verify/{link_id}",
                          headers=_hdrs(token), timeout=20)
        assert v.status_code == 200
        # /auth/me reflects tier
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=_hdrs(token), timeout=15).json()
        assert me["subscription"]["status"] == "active"
        assert me["subscription"]["tier"] == "premium"

    def test_verify_activates_exclusive_tier(self):
        token, _ = _dev_login()
        c = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                          json={"plan": "exclusive"}, headers=_hdrs(token), timeout=20).json()
        link_id = c["payment_link_id"]
        requests.post(f"{BASE_URL}/api/payments/razorpay/verify/{link_id}",
                      headers=_hdrs(token), timeout=20)
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=_hdrs(token), timeout=15).json()
        assert me["subscription"]["tier"] == "exclusive"
        # Persistence via /subscription/status
        st = requests.get(f"{BASE_URL}/api/subscription/status",
                         headers=_hdrs(token), timeout=15).json()
        assert st["subscription"]["tier"] == "exclusive"


# ---------------- PayPal tier-aware ----------------
class TestPayPal:
    def test_paypal_premium_and_capture(self):
        token, _ = _dev_login()
        r = requests.post(f"{BASE_URL}/api/payments/paypal/create-order",
                          json={"plan": "premium"}, headers=_hdrs(token), timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["simulated"] is True
        assert d["amount_usd"] == 5.0
        assert d["tier"] == "premium"
        assert re.match(r"^sim_pp_[0-9a-f]+$", d["order_id"])
        # capture
        cap = requests.post(f"{BASE_URL}/api/payments/paypal/capture",
                            json={"order_id": d["order_id"]},
                            headers=_hdrs(token), timeout=20)
        assert cap.status_code == 200
        sub = cap.json()["subscription"]
        assert sub["status"] == "active"
        assert sub["tier"] == "premium"

    def test_paypal_exclusive(self):
        token, _ = _dev_login()
        r = requests.post(f"{BASE_URL}/api/payments/paypal/create-order",
                          json={"plan": "exclusive"}, headers=_hdrs(token), timeout=20)
        d = r.json()
        assert d["amount_usd"] == 7.6
        assert d["tier"] == "exclusive"
        cap = requests.post(f"{BASE_URL}/api/payments/paypal/capture",
                            json={"order_id": d["order_id"]},
                            headers=_hdrs(token), timeout=20).json()
        assert cap["subscription"]["tier"] == "exclusive"


# ---------------- Helpers to get tokens for different sub states ----------------
def _premium_active_token():
    """User with active Premium-tier sub (NOT trialing)."""
    token, _ = _dev_login("TEST_prem")
    c = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                      json={"plan": "premium"}, headers=_hdrs(token), timeout=20).json()
    requests.post(f"{BASE_URL}/api/payments/razorpay/verify/{c['payment_link_id']}",
                  headers=_hdrs(token), timeout=20)
    return token


def _exclusive_active_token():
    token, _ = _dev_login("TEST_excl")
    c = requests.post(f"{BASE_URL}/api/payments/razorpay/create-link",
                      json={"plan": "exclusive"}, headers=_hdrs(token), timeout=20).json()
    requests.post(f"{BASE_URL}/api/payments/razorpay/verify/{c['payment_link_id']}",
                  headers=_hdrs(token), timeout=20)
    return token


def _trial_token():
    token, _ = _dev_login("TEST_trial")
    requests.post(f"{BASE_URL}/api/subscription/start-trial",
                  headers=_hdrs(token), timeout=15)
    return token


def _no_sub_token():
    token, _ = _dev_login("TEST_nosub")
    return token


_LEAK_MARKERS = ("litellm", "OpenAIException", "Max budget", "budget has been exceeded")


def _no_leak(body_text: str):
    low = body_text.lower()
    for m in _LEAK_MARKERS:
        assert m.lower() not in low, f"Leakage of {m!r} in body: {body_text[:300]}"


# ---------------- Conversation Fixer ----------------
class TestConversationFixer:
    def test_no_sub_returns_402(self):
        token = _no_sub_token()
        r = requests.post(f"{BASE_URL}/api/ai/conversation-fixer",
                          json={"conversation": "hi\nhey", "goal": "reopen"},
                          headers=_hdrs(token), timeout=30)
        assert r.status_code == 402
        body = r.json()
        assert body.get("detail", {}).get("code") == "PREMIUM_REQUIRED"
        _no_leak(r.text)

    def test_trial_returns_suggestions(self):
        token = _trial_token()
        r = requests.post(f"{BASE_URL}/api/ai/conversation-fixer",
                          json={"conversation": "Me: hey\nThem: sup\nMe: how was your day",
                                "goal": "make it more engaging"},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        data = r.json()
        assert isinstance(data["suggestions"], list)
        assert len(data["suggestions"]) == 3
        _no_leak(r.text)

    def test_premium_tier_active_returns_suggestions(self):
        token = _premium_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/conversation-fixer",
                          json={"conversation": "Me: hi\nThem: hey", "goal": "make it engaging"},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        assert isinstance(r.json()["suggestions"], list)
        _no_leak(r.text)


# ---------------- IG Story Reply (Exclusive only) ----------------
class TestIGStoryReply:
    def test_premium_blocked_with_exclusive_required(self):
        token = _premium_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/ig-story-reply",
                          json={"caption": "just got back from Bali"},
                          headers=_hdrs(token), timeout=30)
        assert r.status_code == 402, r.text
        assert r.json()["detail"]["code"] == "EXCLUSIVE_REQUIRED"
        _no_leak(r.text)

    def test_exclusive_returns_suggestions(self):
        token = _exclusive_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/ig-story-reply",
                          json={"caption": "trying matcha for the first time", "count": 3},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert isinstance(d["suggestions"], list) and len(d["suggestions"]) >= 1
        _no_leak(r.text)

    def test_trial_returns_suggestions(self):
        token = _trial_token()
        r = requests.post(f"{BASE_URL}/api/ai/ig-story-reply",
                          json={"caption": "morning coffee on the balcony", "count": 3},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        assert isinstance(r.json()["suggestions"], list)
        _no_leak(r.text)


# ---------------- Social Smart Comment (Exclusive only) ----------------
class TestSocialComment:
    def test_premium_blocked(self):
        token = _premium_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/social-comment",
                          json={"caption": "best dog ever", "style": "funny"},
                          headers=_hdrs(token), timeout=30)
        assert r.status_code == 402
        assert r.json()["detail"]["code"] == "EXCLUSIVE_REQUIRED"
        _no_leak(r.text)

    def test_no_input_returns_400(self):
        token = _exclusive_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/social-comment",
                          json={"style": "funny"},
                          headers=_hdrs(token), timeout=15)
        assert r.status_code == 400, r.text

    def test_funny_style_returns_suggestions(self):
        token = _exclusive_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/social-comment",
                          json={"caption": "trying matcha for the first time", "style": "funny", "count": 3},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert isinstance(d["suggestions"], list) and len(d["suggestions"]) >= 1
        assert d["style"] == "funny"
        _no_leak(r.text)

    def test_genz_style_returns_suggestions(self):
        token = _exclusive_active_token()
        r = requests.post(f"{BASE_URL}/api/ai/social-comment",
                          json={"caption": "got my first apartment keys", "style": "genz", "count": 3},
                          headers=_hdrs(token), timeout=90)
        assert r.status_code == 200, r.text
        assert r.json()["style"] == "genz"
        _no_leak(r.text)
