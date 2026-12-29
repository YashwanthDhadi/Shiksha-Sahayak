from io import BytesIO
from typing import Any

from google import genai
from google.genai import types
from PIL import Image, ImageOps

from app.config import settings
from app.face_schemas import BoundingBox


class FaceDetectionError(RuntimeError):
    """Raised when face detection fails or violates enrollment constraints."""


DETECT_FACES_DECLARATION = types.FunctionDeclaration(
    name="detect_faces",
    description=(
        "Detect all clearly visible human faces in the classroom or student photo "
        "and return normalized 0..1000 bounding boxes [ymin, xmin, ymax, xmax] for each face."
    ),
    parameters=types.Schema(
        type=types.Type.OBJECT,
        properties={
            "faces": types.Schema(
                type=types.Type.ARRAY,
                description="List of detected face bounding boxes in normalized 0..1000 coordinates.",
                items=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "ymin": types.Schema(
                            type=types.Type.INTEGER,
                            description="Top coordinate (0..1000).",
                        ),
                        "xmin": types.Schema(
                            type=types.Type.INTEGER,
                            description="Left coordinate (0..1000).",
                        ),
                        "ymax": types.Schema(
                            type=types.Type.INTEGER,
                            description="Bottom coordinate (0..1000).",
                        ),
                        "xmax": types.Schema(
                            type=types.Type.INTEGER,
                            description="Right coordinate (0..1000).",
                        ),
                    },
                    required=["ymin", "xmin", "ymax", "xmax"],
                ),
            ),
        },
        required=["faces"],
    ),
)

_FACE_PAD_RATIO = 0.15


def _get_client() -> genai.Client:
    if not settings.is_gemini_configured:
        raise FaceDetectionError(
            "Gemini API key is not configured on the backend. Please add GEMINI_API_KEY in .env."
        )
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _clamp_int(value: Any, low: int = 0, high: int = 1000) -> int:
    try:
        parsed = int(round(float(value)))
    except (TypeError, ValueError):
        return low
    return max(low, min(high, parsed))


def _load_image_in_memory(raw_bytes: bytes) -> Image.Image:
    if not raw_bytes:
        raise FaceDetectionError("Uploaded photo is empty. Please capture or choose a valid image.")
    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            transposed = ImageOps.exif_transpose(img)
            return transposed.convert("RGB")
    except Exception as exc:
        raise FaceDetectionError(
            "Could not read the uploaded photo. Please upload a valid JPEG or PNG image."
        ) from exc


def _crop_with_padding(img: Image.Image, box: BoundingBox, pad_ratio: float = _FACE_PAD_RATIO) -> Image.Image:
    width, height = img.size
    left = (box.xmin / 1000.0) * width
    top = (box.ymin / 1000.0) * height
    right = (box.xmax / 1000.0) * width
    bottom = (box.ymax / 1000.0) * height

    box_w = max(1.0, right - left)
    box_h = max(1.0, bottom - top)
    pad_x = box_w * pad_ratio
    pad_y = box_h * pad_ratio

    crop_left = max(0, int(round(left - pad_x)))
    crop_top = max(0, int(round(top - pad_y)))
    crop_right = min(width, int(round(right + pad_x)))
    crop_bottom = min(height, int(round(bottom + pad_y)))

    if crop_right <= crop_left:
        crop_right = min(width, crop_left + 1)
    if crop_bottom <= crop_top:
        crop_bottom = min(height, crop_top + 1)

    return img.crop((crop_left, crop_top, crop_right, crop_bottom))


def _call_gemini_detect_faces(raw_bytes: bytes, mime_type: str) -> list[BoundingBox]:
    client = _get_client()
    vision_model = getattr(settings, "GEMINI_VISION_MODEL", "") or settings.GEMINI_MODEL

    prompt = (
        "Locate every clearly visible human face in this image. "
        "Return each face as a bounding box with integer coordinates normalized to 0..1000 "
        "(ymin, xmin, ymax, xmax). If no clear human faces are visible, return an empty list. "
        "Always respond by calling detect_faces."
    )
    contents: list[Any] = [
        prompt,
        types.Part.from_bytes(data=raw_bytes, mime_type=mime_type or "image/jpeg"),
    ]

    try:
        response = client.models.generate_content(
            model=vision_model,
            contents=contents,
            config=types.GenerateContentConfig(
                temperature=0.0,
                tools=[types.Tool(function_declarations=[DETECT_FACES_DECLARATION])],
                tool_config=types.ToolConfig(
                    function_calling_config=types.FunctionCallingConfig(
                        mode="ANY",
                        allowed_function_names=["detect_faces"],
                    )
                ),
            ),
        )
    except Exception as exc:
        raise FaceDetectionError(f"Could not detect faces with AI vision service: {exc}") from exc

    function_call = None
    for candidate in response.candidates or []:
        content = getattr(candidate, "content", None)
        for part in getattr(content, "parts", None) or []:
            fc = getattr(part, "function_call", None)
            if fc is not None:
                function_call = fc
                break
        if function_call is not None:
            break

    if function_call is None or getattr(function_call, "args", None) is None:
        raise FaceDetectionError("Vision service did not return face coordinates. Please try again.")

    args = dict(function_call.args)
    raw_faces = args.get("faces") or []
    boxes: list[BoundingBox] = []
    for item in raw_faces:
        if not isinstance(item, dict):
            continue
        ymin = _clamp_int(item.get("ymin"))
        xmin = _clamp_int(item.get("xmin"))
        ymax = _clamp_int(item.get("ymax"))
        xmax = _clamp_int(item.get("xmax"))
        if ymax <= ymin or xmax <= xmin:
            continue
        boxes.append(BoundingBox(ymin=ymin, xmin=xmin, ymax=ymax, xmax=xmax))

    return boxes


def detect_faces_in_group_photo(
    raw_bytes: bytes,
    mime_type: str = "image/jpeg",
) -> list[tuple[BoundingBox, Image.Image]]:
    """Detect all visible faces in a photo in RAM and return padded RGB crops."""
    img = _load_image_in_memory(raw_bytes)
    boxes = _call_gemini_detect_faces(raw_bytes, mime_type)
    results: list[tuple[BoundingBox, Image.Image]] = []
    for box in boxes:
        crop = _crop_with_padding(img, box)
        results.append((box, crop))
    return results


def detect_single_face_for_enrollment(
    raw_bytes: bytes,
    mime_type: str = "image/jpeg",
) -> Image.Image:
    """Enforce that an enrollment photo contains exactly one clear face and return its crop."""
    detected = detect_faces_in_group_photo(raw_bytes, mime_type)
    if len(detected) == 0:
        raise FaceDetectionError(
            "No clear face was found in this photo. Please upload a well-lit front-facing photo of one student."
        )
    if len(detected) > 1:
        raise FaceDetectionError(
            f"Found {len(detected)} faces in this photo. Please upload a solo photo showing only one student."
        )
    return detected[0][1]
