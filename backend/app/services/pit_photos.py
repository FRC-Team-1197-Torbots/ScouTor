import io
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_DIMENSION = 1600
JPEG_QUALITY = 85
MAX_UPLOAD_BYTES = 15 * 1024 * 1024


class InvalidPhotoError(Exception):
    pass


def save_pit_photo(raw_bytes: bytes, photos_dir: str, event_key: str, team_number: int) -> tuple[str, str]:
    """Validate, normalize, and persist an uploaded pit photo.

    Re-encodes as JPEG, auto-orients from EXIF then strips all metadata
    (a scout's phone may embed GPS location), and caps the longest side —
    keeps disk usage predictable and avoids leaking location data.

    Returns (relative_filename, content_type). Raises InvalidPhotoError if
    the upload isn't a decodable image or exceeds the size cap.
    """
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise InvalidPhotoError("Photo exceeds maximum upload size")

    try:
        image = Image.open(io.BytesIO(raw_bytes))
        image.load()
    except UnidentifiedImageError as exc:
        raise InvalidPhotoError("Uploaded file is not a valid image") from exc

    image = ImageOps.exif_transpose(image)
    if image.mode != "RGB":
        image = image.convert("RGB")
    image.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.LANCZOS)
    image.info = {}

    directory = Path(photos_dir) / event_key / str(team_number)
    directory.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}.jpg"
    image.save(directory / filename, format="JPEG", quality=JPEG_QUALITY)

    relative_filename = f"{event_key}/{team_number}/{filename}"
    return relative_filename, "image/jpeg"


def photo_path(photos_dir: str, relative_filename: str) -> Path:
    return Path(photos_dir) / relative_filename
