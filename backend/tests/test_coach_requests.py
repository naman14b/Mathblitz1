"""The Coach API keeps serving other requests during a lesson, and counts each answer once."""
import asyncio
import threading
import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from backend import server
from backend.db import init_db


def attempt(attempt_id):
    return {
        "attempt_id": attempt_id,
        "prompt": "2 + 2",
        "player_answer": "4",
        "correct_answer": "4",
        "is_correct": True,
        "topic": "arithmetic",
    }


def client():
    return AsyncClient(transport=ASGITransport(app=server.app), base_url="http://test")


@pytest.mark.asyncio
async def test_lesson_does_not_block_other_requests(monkeypatch):
    await init_db()
    started, release = threading.Event(), threading.Event()
    real_workflow = server.coaching_workflow

    class SlowWorkflow:
        def invoke(self, state):
            started.set()
            assert release.wait(10), "other requests were blocked by the lesson"
            return real_workflow.invoke(state)

    monkeypatch.setattr(server, "coaching_workflow", SlowWorkflow())

    async with client() as ac:
        lesson = asyncio.create_task(
            ac.post("/api/coach/start-session", json={"player_id": f"p_{uuid.uuid4().hex}"})
        )
        try:
            assert await asyncio.to_thread(started.wait, 5)
            other = await asyncio.wait_for(ac.get("/api/coach/profile/p_someone_else"), 5)
            assert other.status_code == 200
            assert not lesson.done()
        finally:
            release.set()
        assert (await lesson).status_code == 200


@pytest.mark.asyncio
async def test_repeated_attempts_are_counted_once():
    await init_db()
    player, attempt_id = f"p_{uuid.uuid4().hex}", f"att_{uuid.uuid4().hex}"
    twice = {"player_id": player, "attempts": [attempt(attempt_id), attempt(attempt_id)]}

    async with client() as ac:
        first = await ac.post("/api/coach/record-attempts", json=twice)
        again = await ac.post("/api/coach/record-attempts", json=twice)
        # An id that was already stored for another player must not fail the whole batch
        other = await ac.post(
            "/api/coach/record-attempts",
            json={"player_id": f"p_{uuid.uuid4().hex}", "attempts": [attempt(attempt_id), attempt(f"{attempt_id}b")]},
        )

    assert first.json()["recorded"] == 1
    assert again.json()["recorded"] == 0
    assert other.status_code == 200 and other.json()["recorded"] == 1
