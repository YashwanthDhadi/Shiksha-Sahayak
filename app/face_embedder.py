from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from app.config import settings


class FaceEmbeddingError(RuntimeError):
    """Raised when a cropped face cannot be converted into an embedding vector."""


def _resolve_w600k_path() -> Path:
    return settings.ARCFACE_MODEL_DIR / "models" / "buffalo_l" / "w600k_r50.onnx"


@lru_cache(maxsize=1)
def _get_arcface_model() -> Any:
    """Lazily load and cache the ArcFace ONNX recognition model (CPUExecutionProvider)."""
    import insightface

    model_path = _resolve_w600k_path()
    if not model_path.exists():
        settings.ARCFACE_MODEL_DIR.mkdir(parents=True, exist_ok=True)
        from insightface.app import FaceAnalysis

        app = FaceAnalysis(
            name="buffalo_l",
            root=str(settings.ARCFACE_MODEL_DIR),
            allowed_modules=["detection", "recognition"],
            providers=["CPUExecutionProvider"],
        )
        app.prepare(ctx_id=-1, det_size=(640, 640))

    if not model_path.exists():
        raise FaceEmbeddingError(f"ArcFace model weights not found at {model_path}.")

    model = insightface.model_zoo.get_model(
        str(model_path),
        providers=["CPUExecutionProvider"],
    )
    model.prepare(ctx_id=-1)
    return model


def _preprocess_crop_to_bgr(crop: Image.Image) -> np.ndarray:
    """Resize an RGB PIL face crop to 112x112 uint8 BGR for ArcFaceONNX.get_feat."""
    rgb_112 = crop.convert("RGB").resize((112, 112), Image.Resampling.BILINEAR)
    rgb_arr = np.asarray(rgb_112, dtype=np.uint8)
    # ArcFaceONNX.get_feat uses cv2.dnn.blobFromImages(..., swapRB=True, mean=127.5, std=127.5)
    # which expects BGR input and converts it to normalized RGB ((px - 127.5) / 127.5).
    return rgb_arr[:, :, ::-1].copy()


def _l2_normalize(vec: np.ndarray) -> list[float]:
    flat = vec.astype(np.float32).reshape(-1)
    norm = float(np.linalg.norm(flat))
    if norm <= 0.0 or not np.isfinite(norm):
        raise FaceEmbeddingError("Generated face embedding has invalid norm.")
    normalized = flat / norm
    return [float(x) for x in normalized]


def embed_face_crop(crop: Image.Image) -> list[float]:
    """Convert an in-memory cropped PIL face image into an L2-normalized 512-d vector."""
    if crop is None:
        raise FaceEmbeddingError("Face crop is missing.")
    try:
        bgr_img = _preprocess_crop_to_bgr(crop)
        model = _get_arcface_model()
        feat = model.get_feat(bgr_img)
        return _l2_normalize(np.asarray(feat))
    except FaceEmbeddingError:
        raise
    except Exception as exc:
        raise FaceEmbeddingError(f"Could not extract face embedding: {exc}") from exc
