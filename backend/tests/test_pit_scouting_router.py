import io
import json

import pytest
from httpx import AsyncClient, ASGITransport
from PIL import Image

from app.database import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


VALID_RECORD = {
    "client_id": "11111111-1111-1111-1111-111111111111",
    "event_key": "2026casd",
    "team_number": 1197,
    "scout_name": "Bob",
    "timestamp": "2026-03-15T09:00:00Z",
    "source": "human",
    "confidence": 1.0,
    "season": 2026,
    "pit": {
        "drivetrain_type": "swerve",
        "weight_lbs": 120,
        "length_in": 30,
        "width_in": 30,
        "game_piece_handling": "intake + shooter",
        "auto_capabilities": "3 fuel auto",
        "notes": "solid robot",
        "hopper_capacity": 20,
    },
}


def make_jpeg_bytes(size=(2000, 1000)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, color=(120, 20, 20)).save(buf, format="JPEG")
    return buf.getvalue()


@pytest.fixture
async def client():
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


async def test_submit_pit_record_without_photo(client: AsyncClient):
    response = await client.post(
        "/api/pit/records", data={"record": json.dumps(VALID_RECORD)}
    )
    assert response.status_code == 201
    body = response.json()
    assert body["photo_status"] == "pending"
    assert body["photo_url"] is None


async def test_submit_pit_record_with_photo(client: AsyncClient):
    response = await client.post(
        "/api/pit/records",
        data={"record": json.dumps(VALID_RECORD)},
        files={"photo": ("robot.jpg", make_jpeg_bytes(), "image/jpeg")},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["photo_status"] == "captured"
    assert body["photo_url"] == f"/api/pit/records/{body['id']}/photo"


async def test_submitted_photo_is_resized_and_reencoded(client: AsyncClient):
    response = await client.post(
        "/api/pit/records",
        data={"record": json.dumps(VALID_RECORD)},
        files={"photo": ("robot.jpg", make_jpeg_bytes((2000, 1000)), "image/jpeg")},
    )
    record_id = response.json()["id"]

    photo_response = await client.get(f"/api/pit/records/{record_id}/photo")
    assert photo_response.status_code == 200
    assert photo_response.headers["content-type"] == "image/jpeg"

    image = Image.open(io.BytesIO(photo_response.content))
    assert max(image.size) <= 1600
    assert image.getexif() == {} or len(image.getexif()) == 0


async def test_submit_pit_record_rejects_non_image_upload(client: AsyncClient):
    response = await client.post(
        "/api/pit/records",
        data={"record": json.dumps(VALID_RECORD)},
        files={"photo": ("notes.txt", b"this is not an image", "text/plain")},
    )
    assert response.status_code == 422


async def test_submit_pit_record_missing_required_fields(client: AsyncClient):
    response = await client.post("/api/pit/records", data={"record": json.dumps({})})
    assert response.status_code == 422


async def test_submit_pit_record_no_hopper_capacity_and_not_no_hopper_422(client: AsyncClient):
    bad = {**VALID_RECORD, "pit": {**VALID_RECORD["pit"], "hopper_capacity": None}}
    response = await client.post("/api/pit/records", data={"record": json.dumps(bad)})
    assert response.status_code == 422


async def test_submit_pit_record_no_hopper_true_without_capacity_ok(client: AsyncClient):
    record = {**VALID_RECORD, "pit": {**VALID_RECORD["pit"], "hopper_capacity": None, "no_hopper": True}}
    response = await client.post("/api/pit/records", data={"record": json.dumps(record)})
    assert response.status_code == 201
    assert response.json()["pit"]["no_hopper"] is True


async def test_submit_pit_record_with_hopper_capacity_ok(client: AsyncClient):
    response = await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    assert response.status_code == 201
    assert response.json()["pit"]["hopper_capacity"] == 20


async def test_submit_pit_record_is_idempotent_by_client_id(client: AsyncClient):
    r1 = await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    r2 = await client.post(
        "/api/pit/records",
        data={"record": json.dumps({**VALID_RECORD, "scout_name": "Updated Bob"})},
    )
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]

    from app.database import SessionLocal
    from app.models.pit_scouting_record import PitScoutingRecord

    db = SessionLocal()
    try:
        rows = db.query(PitScoutingRecord).filter(
            PitScoutingRecord.client_id == VALID_RECORD["client_id"]
        ).all()
        assert len(rows) == 1
        assert rows[0].scout_name == "Updated Bob"
    finally:
        db.close()


async def test_get_photo_404_when_no_photo(client: AsyncClient):
    response = await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    record_id = response.json()["id"]
    photo_response = await client.get(f"/api/pit/records/{record_id}/photo")
    assert photo_response.status_code == 404


async def test_get_photo_404_for_missing_record(client: AsyncClient):
    response = await client.get("/api/pit/records/999999/photo")
    assert response.status_code == 404


async def test_submit_pit_record_returns_pit_capabilities(client: AsyncClient):
    response = await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    body = response.json()
    assert body["pit"]["drivetrain_type"] == "swerve"
    assert body["pit"]["game_piece_handling"] == "intake + shooter"


async def test_list_pit_records_includes_pit_capabilities(client: AsyncClient):
    await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    response = await client.get(
        "/api/pit/records", params={"event_key": "2026casd", "team_number": 1197}
    )
    data = response.json()
    assert len(data) == 1
    assert data[0]["pit"]["auto_capabilities"] == "3 fuel auto"


async def test_list_pit_records_scoped_to_event_and_team(client: AsyncClient):
    other_team = {**VALID_RECORD, "client_id": "22222222-2222-2222-2222-222222222222", "team_number": 254}
    other_event = {**VALID_RECORD, "client_id": "33333333-3333-3333-3333-333333333333", "event_key": "2026other"}
    await client.post("/api/pit/records", data={"record": json.dumps(VALID_RECORD)})
    await client.post("/api/pit/records", data={"record": json.dumps(other_team)})
    await client.post("/api/pit/records", data={"record": json.dumps(other_event)})

    response = await client.get("/api/pit/records", params={"event_key": "2026casd"})
    assert response.status_code == 200
    assert len(response.json()) == 2

    response = await client.get(
        "/api/pit/records", params={"event_key": "2026casd", "team_number": 1197}
    )
    assert len(response.json()) == 1
