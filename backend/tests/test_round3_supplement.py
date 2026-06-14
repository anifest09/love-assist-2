"""Supplemental Round-3 tests requested by the review:
- /auth/dev-login dev_ token shape
- /auth/me + /auth/logout invalidation
- /admin/stats 403 (non-admin) and 200 (admin)
- /ai/suggestions count=3 (crush/normal)
- /ai/first-message count=2
- /ai/translate Chinese with 2 inputs
- Sweep all AI responses for forbidden error leakage: 'litellm', 'OpenAIException',
  'Max budget', 'budget has been exceeded' (case-insensitive)
"""
import os
import re
import uuid
import json
import pytest
import requests

BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
FORBIDDEN_LEAKS = ["litellm", "openaiexception", "max budget", "budget has been exceeded"]


def _dev_login(api_client, email=None, prefix="TEST_sup"):
    email = email or f"{prefix}_{uuid.uuid4().hex[:8]}@loveassist.ai"
    r = api_client.post(
        f"{BASE_URL}/api/auth/dev-login",
        json={"name": "TEST Sup", "email": email},
        timeout=30,
    )
    assert r.status_code == 200, r.text
    d = r.json()
    return d["session_token"], d["user"], email


def _auth_h(token):
    return {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}


def _start_trial(token):
    requests.post(
        f"{BASE_URL}/api/subscription/start-trial",
        headers=_auth_h(token),
        timeout=30,
    )


def _assert_no_leak(text):
    low = text.lower()
    for needle in FORBIDDEN_LEAKS:
        assert needle not in low, f"raw LLM error leaked ({needle!r}) in response: {text[:400]}"


# ---------------------- Auth ----------------------
class TestAuth:
    def test_dev_login_token_shape(self, api_client):
        token, user, email = _dev_login(api_client, prefix="TEST_sup_devlogin")
        assert isinstance(token, str)
        assert token.startswith("dev_"), f"expected dev_ prefix, got: {token[:10]}"
        assert user.get("email") == email
        assert user.get("user_id")

    def test_auth_me_with_dev_token(self, api_client):
        token, user, email = _dev_login(api_client, prefix="TEST_sup_me")
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=_auth_h(token), timeout=30)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["email"] == email
        assert "subscription" in body

    def test_logout_invalidates_session(self, api_client):
        token, _user, _email = _dev_login(api_client, prefix="TEST_sup_logout")
        # logout
        r = requests.post(
            f"{BASE_URL}/api/auth/logout", headers=_auth_h(token), timeout=30
        )
        assert r.status_code in (200, 204), r.text
        # subsequent /auth/me must fail
        r2 = requests.get(
            f"{BASE_URL}/api/auth/me", headers=_auth_h(token), timeout=30
        )
        assert r2.status_code == 401, f"expected 401 after logout, got {r2.status_code}: {r2.text}"


# ---------------------- Admin ----------------------
class TestAdmin:
    def test_admin_stats_forbidden_for_non_admin(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_nonadm")
        r = requests.get(
            f"{BASE_URL}/api/admin/stats", headers=_auth_h(token), timeout=30
        )
        assert r.status_code == 403, f"expected 403, got {r.status_code}: {r.text}"

    def test_admin_stats_ok_for_admin(self, api_client):
        # Admin email is configured in backend/.env
        token, user, email = _dev_login(api_client, email="deepaksinghania755@gmail.com")
        assert email == "deepaksinghania755@gmail.com"
        r = requests.get(
            f"{BASE_URL}/api/admin/stats", headers=_auth_h(token), timeout=30
        )
        assert r.status_code == 200, f"expected 200, got {r.status_code}: {r.text}"
        body = r.json()
        # Verify presence of expected stat keys (lenient — at least these two)
        assert "total_users" in body, body
        assert "signups_today" in body, body


# ---------------------- AI: suggestions / first-message ----------------------
class TestAISuggestionsAndFirstMessage:
    def test_suggestions_crush_normal_count3(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_sug")
        _start_trial(token)
        body = {
            "context": "She just texted: 'finally home after a long day, what about you?'",
            "relationship": "crush",
            "mode": "normal",
            "count": 3,
        }
        r = requests.post(
            f"{BASE_URL}/api/ai/suggestions",
            headers=_auth_h(token),
            json=body,
            timeout=120,
        )
        assert r.status_code == 200, r.text
        text = r.text
        _assert_no_leak(text)
        sugg = r.json()["suggestions"]
        assert isinstance(sugg, list)
        assert len(sugg) == 3, f"expected 3, got {len(sugg)}: {sugg}"
        for s in sugg:
            assert isinstance(s, str) and s.strip()

    def test_first_message_loves_indie_music_count2(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_first")
        _start_trial(token)
        body = {"about_person": "Loves indie music", "count": 2}
        r = requests.post(
            f"{BASE_URL}/api/ai/first-message",
            headers=_auth_h(token),
            json=body,
            timeout=120,
        )
        assert r.status_code == 200, r.text
        _assert_no_leak(r.text)
        data = r.json()
        sugg = data.get("suggestions") or data.get("messages") or data.get("first_messages")
        assert isinstance(sugg, list), f"unexpected shape: {data}"
        assert len(sugg) == 2, f"expected 2, got {len(sugg)}: {sugg}"
        for s in sugg:
            # Items may be strings or dicts with 'text' field — accept either
            if isinstance(s, dict):
                assert any(isinstance(v, str) and v.strip() for v in s.values())
            else:
                assert isinstance(s, str) and s.strip()


# ---------------------- Translate (2 inputs each) ----------------------
class TestTranslateExtra:
    def test_translate_korean_two_inputs(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_ko2")
        _start_trial(token)
        r = requests.post(
            f"{BASE_URL}/api/ai/translate",
            headers=_auth_h(token),
            json={
                "texts": ["Hey, how are you?", "I love you"],
                "target_language": "ko",
            },
            timeout=120,
        )
        assert r.status_code == 200, r.text
        _assert_no_leak(r.text)
        translations = r.json()["translations"]
        assert isinstance(translations, list) and len(translations) == 2
        joined = "".join(translations)
        assert re.search(r"[\uac00-\ud7a3]", joined), f"expected Hangul in: {translations}"

    def test_translate_chinese_two_inputs(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_zh2")
        _start_trial(token)
        r = requests.post(
            f"{BASE_URL}/api/ai/translate",
            headers=_auth_h(token),
            json={
                "texts": ["Hey, how are you?", "I love you"],
                "target_language": "zh-CN",
            },
            timeout=120,
        )
        assert r.status_code == 200, r.text
        _assert_no_leak(r.text)
        translations = r.json()["translations"]
        assert isinstance(translations, list) and len(translations) == 2
        joined = "".join(translations)
        assert re.search(r"[\u4e00-\u9fff]", joined), f"expected Chinese in: {translations}"


# ---------------------- Multi-LLM fallback / leakage sweep ----------------------
class TestNoLLMErrorLeakage:
    """Hit every AI endpoint and assert no raw provider error strings reach the client."""

    def test_no_leakage_across_ai_endpoints(self, api_client):
        token, _u, _e = _dev_login(api_client, prefix="TEST_sup_leak")
        _start_trial(token)

        endpoints = [
            ("POST", "/api/ai/suggestions", {
                "context": "She said: 'how's your week going?'",
                "relationship": "crush",
                "mode": "normal",
                "count": 2,
            }),
            ("POST", "/api/ai/first-message", {
                "about_person": "Loves indie music",
                "count": 2,
            }),
            ("POST", "/api/ai/translate", {
                "texts": ["Good morning!"],
                "target_language": "ko",
            }),
        ]

        for method, path, payload in endpoints:
            r = requests.request(
                method,
                f"{BASE_URL}{path}",
                headers=_auth_h(token),
                json=payload,
                timeout=120,
            )
            # Acceptable: 200 (success) or 503 (AI_UNAVAILABLE if all providers down)
            assert r.status_code in (200, 503), (
                f"{path} unexpected {r.status_code}: {r.text[:300]}"
            )
            _assert_no_leak(r.text)
