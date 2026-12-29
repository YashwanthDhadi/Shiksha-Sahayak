import math
from typing import Sequence

from app.face_schemas import (
    BoundingBox,
    MatchedStudentDraft,
    StudentOut,
    UnrecognizedFaceDraft,
)


def cosine_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
    """Compute cosine similarity between two embedding vectors."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0

    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for a, b in zip(vec_a, vec_b):
        fa = float(a)
        fb = float(b)
        dot += fa * fb
        norm_a += fa * fa
        norm_b += fb * fb

    denom = math.sqrt(norm_a) * math.sqrt(norm_b)
    if denom <= 0.0:
        return 0.0
    sim = dot / denom
    return max(-1.0, min(1.0, sim))


def match_faces(
    detected_faces: list[tuple[BoundingBox, list[float]]],
    enrolled_students: list[tuple[StudentOut, list[list[float]]]],
    threshold: float,
) -> tuple[list[MatchedStudentDraft], list[UnrecognizedFaceDraft]]:
    """
    Match detected classroom faces to enrolled students using 1-to-1 greedy cosine assignment.

    Each detected face matches at most one student and each student matches at most one face.
    Faces below `threshold` (or left unassigned) are returned in `unrecognized_faces` and never force-matched.
    """
    candidates: list[tuple[float, int, int]] = []
    best_sim_by_face: dict[int, float] = {}

    for face_idx, (_, face_vec) in enumerate(detected_faces):
        face_best: float | None = None
        for student_idx, (_, student_embeddings) in enumerate(enrolled_students):
            if not student_embeddings:
                continue
            best_for_student = max(
                cosine_similarity(face_vec, emb) for emb in student_embeddings
            )
            if face_best is None or best_for_student > face_best:
                face_best = best_for_student
            if best_for_student >= threshold:
                candidates.append((best_for_student, face_idx, student_idx))
        if face_best is not None:
            best_sim_by_face[face_idx] = face_best

    candidates.sort(key=lambda item: (-item[0], item[1], item[2]))

    assigned_faces: set[int] = set()
    assigned_students: set[int] = set()
    student_matches: dict[int, tuple[float, BoundingBox]] = {}

    for sim, face_idx, student_idx in candidates:
        if face_idx in assigned_faces or student_idx in assigned_students:
            continue
        assigned_faces.add(face_idx)
        assigned_students.add(student_idx)
        student_matches[student_idx] = (sim, detected_faces[face_idx][0])

    matched_students: list[MatchedStudentDraft] = []
    for student_idx, (student, _) in enumerate(enrolled_students):
        if student_idx in student_matches:
            sim, box = student_matches[student_idx]
            matched_students.append(
                MatchedStudentDraft(
                    student_id=student.id,
                    roll_no=student.roll_no,
                    full_name=student.full_name,
                    status="present",
                    match_confidence=round(sim, 4),
                    box_2d=box,
                )
            )
        else:
            matched_students.append(
                MatchedStudentDraft(
                    student_id=student.id,
                    roll_no=student.roll_no,
                    full_name=student.full_name,
                    status="absent",
                    match_confidence=None,
                    box_2d=None,
                )
            )

    unrecognized_faces: list[UnrecognizedFaceDraft] = []
    for face_idx, (box, _) in enumerate(detected_faces):
        if face_idx in assigned_faces:
            continue
        best_sim = best_sim_by_face.get(face_idx)
        unrecognized_faces.append(
            UnrecognizedFaceDraft(
                face_index=face_idx,
                box_2d=box,
                best_similarity=round(best_sim, 4) if best_sim is not None else None,
            )
        )

    return matched_students, unrecognized_faces
