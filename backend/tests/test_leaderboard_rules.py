"""The leaderboard hides rude names, keeps real ones, and refuses impossible scores."""
import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from backend import server
from backend.ai.prompts import build_boss_reaction_prompt, build_boss_taunt_prompt
from backend.db import init_db
from backend.leaderboard_rules import public_name

REAL_NAMES = [
    "Asha", "Harshit", "Nishit", "Shital", "Gandhi", "Hardik", "Dikshit", "Chutki", "Bhosale", "Randeep",
    "Saxena", "Assam Tiger", "Cassie", "Kulbhushan", "Fakhruddin", "Lavanya", "Aarav 07", "अनाया", "Mc Donald", "Titli",
]
RUDE_NAMES = ["fuck", "FuuuCk you", "f u c k", "F.U.C.K", "sh1t", "$hit", "big a$$", "Chutiya", "MADARCHOD", "gandu99", "bsdk"]


@pytest.mark.parametrize("name", REAL_NAMES)
def test_real_names_are_kept(name):
    assert public_name(f"  {name} ") == name


@pytest.mark.parametrize("name", RUDE_NAMES + ["www.spam.in", "call 9876543210", "a@b.com", " ", "\u200b"])
def test_rude_names_and_contact_details_are_hidden(name):
    assert public_name(name) == "Player"


def test_boss_prompts_have_no_player_name():
    assert "a player" in build_boss_taunt_prompt(2, 20)
    assert "the player" in build_boss_reaction_prompt(2, 12, 20, True)


@pytest.mark.asyncio
async def test_scores_and_names_are_checked_when_sent():
    await init_db()
    name = f"T{uuid.uuid4().hex[:8]}x"
    async with AsyncClient(transport=ASGITransport(app=server.app), base_url="http://test") as ac:
        async def send(username, score, mode="classic"):
            body = {"username": username, "score": score, "age_group": "8-10", "game_mode": mode}
            return (await ac.post("/api/leaderboard", json=body)).status_code

        assert await send(name, 2995) == 201
        assert await send("fuck", 2990) == 201
        assert await send(name, 3001) == 400
        assert await send(name, 11, "daily") == 400
        assert await send(name, 10, "daily") == 201
        rows = (await ac.get("/api/leaderboard", params={"limit": 100})).json()
        assert any(row["username"] == name and row["score"] == 2995 for row in rows)
        assert any(row["username"] == "Player" and row["score"] == 2990 for row in rows)
        assert all(row["score"] <= 3000 for row in rows)
        boss = await ac.get("/api/math-boss/challenge", params={"level": 1, "player_name": "Asha", "wins": 10})
        assert boss.status_code == 200
