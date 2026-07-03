import pytest
from httpx import AsyncClient, ASGITransport

from app.database import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


async def test_register_new_scout(client: AsyncClient):
    response = await client.post("/api/scouts", json={"name": "Alice"})
    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Alice"
    assert "id" in body


async def test_register_is_idempotent_exact_match(client: AsyncClient):
    r1 = await client.post("/api/scouts", json={"name": "Alice"})
    r2 = await client.post("/api/scouts", json={"name": "Alice"})
    assert r1.json()["id"] == r2.json()["id"]


async def test_register_is_idempotent_case_insensitive(client: AsyncClient):
    r1 = await client.post("/api/scouts", json={"name": "Alice"})
    r2 = await client.post("/api/scouts", json={"name": "alice"})
    r3 = await client.post("/api/scouts", json={"name": "ALICE"})
    assert r1.json()["id"] == r2.json()["id"] == r3.json()["id"]


async def test_register_normalizes_whitespace(client: AsyncClient):
    r1 = await client.post("/api/scouts", json={"name": "Alice"})
    r2 = await client.post("/api/scouts", json={"name": "  Alice  "})
    r3 = await client.post("/api/scouts", json={"name": "Alice   Smith"})
    assert r1.json()["id"] == r2.json()["id"]
    assert r3.json()["name"] == "Alice Smith"


async def test_register_rejects_empty_name(client: AsyncClient):
    response = await client.post("/api/scouts", json={"name": ""})
    assert response.status_code == 422


async def test_register_rejects_whitespace_only_name(client: AsyncClient):
    response = await client.post("/api/scouts", json={"name": "   "})
    assert response.status_code == 422


async def test_register_rejects_missing_name(client: AsyncClient):
    response = await client.post("/api/scouts", json={})
    assert response.status_code == 422


async def test_list_scouts_sorted(client: AsyncClient):
    await client.post("/api/scouts", json={"name": "Charlie"})
    await client.post("/api/scouts", json={"name": "alice"})
    await client.post("/api/scouts", json={"name": "Bob"})

    response = await client.get("/api/scouts")
    assert response.status_code == 200
    names = [s["name"] for s in response.json()]
    assert names == ["alice", "Bob", "Charlie"]


async def test_list_scouts_empty(client: AsyncClient):
    response = await client.get("/api/scouts")
    assert response.status_code == 200
    assert response.json() == []
