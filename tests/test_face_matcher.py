import math

from app.face_matcher import cosine_similarity, match_faces
from app.face_schemas import BoundingBox, StudentOut


def _unit_vec(index: int, dim: int = 512) -> list[float]:
    vec = [0.0] * dim
    vec[index] = 1.0
    return vec


def _mixed_vec(weights: dict[int, float], dim: int = 512) -> list[float]:
    vec = [0.0] * dim
    for idx, val in weights.items():
        vec[idx] = val
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec]


def _student(sid: str, name: str, roll: str = "1", cls: str = "Class 4") -> StudentOut:
    return StudentOut(
        id=sid,
        teacher_id="demo-priya",
        roll_no=roll,
        full_name=name,
        class_name=cls,
        embedding_count=1,
        created_at="2026-12-29T00:00:00Z",
    )


def test_cosine_similarity_identities_and_edge_cases():
    a = _unit_vec(0)
    b = _unit_vec(1)
    assert cosine_similarity(a, a) == 1.0
    assert cosine_similarity(a, b) == 0.0
    assert cosine_similarity(a, [-x for x in a]) == -1.0
    assert cosine_similarity([], []) == 0.0
    assert cosine_similarity([0.0, 0.0], [1.0, 0.0]) == 0.0
    assert cosine_similarity([1.0, 0.0], [1.0]) == 0.0


def test_threshold_cutoff_keeps_below_threshold_unrecognized():
    s1 = _student("s1", "Aarav", "01")
    enrolled = [(s1, [_unit_vec(0)])]

    # Build a vector with cosine similarity = 0.41 to _unit_vec(0)
    below_vec = _mixed_vec({0: 0.41, 1: math.sqrt(1.0 - 0.41**2)})
    box = BoundingBox(ymin=100, xmin=100, ymax=300, xmax=300)

    matched, unrecognized = match_faces(
        detected_faces=[(box, below_vec)],
        enrolled_students=enrolled,
        threshold=0.42,
    )

    assert len(matched) == 1
    assert matched[0].status == "absent"
    assert matched[0].match_confidence is None
    assert matched[0].box_2d is None

    assert len(unrecognized) == 1
    assert unrecognized[0].face_index == 0
    assert unrecognized[0].box_2d == box
    assert unrecognized[0].best_similarity == 0.41

    # Exactly at threshold (0.42) should match
    at_vec = _mixed_vec({0: 0.42, 1: math.sqrt(1.0 - 0.42**2)})
    matched_ok, unrecognized_ok = match_faces(
        detected_faces=[(box, at_vec)],
        enrolled_students=enrolled,
        threshold=0.42,
    )
    assert matched_ok[0].status == "present"
    assert matched_ok[0].match_confidence == 0.42
    assert matched_ok[0].box_2d == box
    assert unrecognized_ok == []


def test_greedy_one_to_one_assignment_prevents_double_matching():
    s1 = _student("s1", "Aarav", "01")
    s2 = _student("s2", "Diya", "02")
    enrolled = [
        (s1, [_unit_vec(0)]),
        (s2, [_unit_vec(1)]),
    ]

    # face0 strongly matches s1 (0.95)
    # face1 also looks somewhat like s1 (0.75) and matches s2 (0.60)
    # Greedy 1-to-1 must assign face0 -> s1, then face1 -> s2.
    face0 = (
        BoundingBox(ymin=10, xmin=10, ymax=100, xmax=100),
        _mixed_vec({0: 0.95, 2: math.sqrt(1.0 - 0.95**2)}),
    )
    face1 = (
        BoundingBox(ymin=10, xmin=200, ymax=100, xmax=300),
        _mixed_vec({0: 0.75, 1: 0.60, 3: math.sqrt(1.0 - 0.75**2 - 0.60**2)}),
    )

    matched, unrecognized = match_faces(
        detected_faces=[face0, face1],
        enrolled_students=enrolled,
        threshold=0.42,
    )

    by_id = {m.student_id: m for m in matched}
    assert by_id["s1"].status == "present"
    assert by_id["s1"].box_2d == face0[0]
    assert by_id["s1"].match_confidence == 0.95

    assert by_id["s2"].status == "present"
    assert by_id["s2"].box_2d == face1[0]
    assert by_id["s2"].match_confidence == 0.6

    assert unrecognized == []


def test_unrecognized_faces_never_force_matched_even_with_absent_students():
    s1 = _student("s1", "Aarav", "01")
    s2 = _student("s2", "Diya", "02")
    enrolled = [
        (s1, [_unit_vec(0)]),
        (s2, [_unit_vec(1)]),
    ]

    # Two faces both match s1, neither matches s2
    face0 = (
        BoundingBox(ymin=10, xmin=10, ymax=100, xmax=100),
        _mixed_vec({0: 0.92, 4: math.sqrt(1.0 - 0.92**2)}),
    )
    face1 = (
        BoundingBox(ymin=10, xmin=200, ymax=100, xmax=300),
        _mixed_vec({0: 0.70, 5: math.sqrt(1.0 - 0.70**2)}),
    )
    face2 = (
        BoundingBox(ymin=10, xmin=400, ymax=100, xmax=500),
        _unit_vec(6),
    )

    matched, unrecognized = match_faces(
        detected_faces=[face0, face1, face2],
        enrolled_students=enrolled,
        threshold=0.42,
    )

    by_id = {m.student_id: m for m in matched}
    assert by_id["s1"].status == "present"
    assert by_id["s2"].status == "absent"
    assert by_id["s2"].box_2d is None

    assert len(unrecognized) == 2
    assert [u.face_index for u in unrecognized] == [1, 2]


def test_multi_embedding_uses_max_similarity_and_handles_zero_faces():
    s1 = _student("s1", "Aarav", "01")
    s2 = _student("s2", "Diya", "02")
    enrolled = [
        (s1, [_unit_vec(0), _unit_vec(10), _unit_vec(20)]),
        (s2, []),
    ]

    matched_zero, unrecognized_zero = match_faces([], enrolled, threshold=0.42)
    assert all(m.status == "absent" for m in matched_zero)
    assert unrecognized_zero == []

    box = BoundingBox(ymin=50, xmin=50, ymax=150, xmax=150)
    matched, unrecognized = match_faces(
        detected_faces=[(box, _unit_vec(20))],
        enrolled_students=enrolled,
        threshold=0.42,
    )
    by_id = {m.student_id: m for m in matched}
    assert by_id["s1"].status == "present"
    assert by_id["s1"].match_confidence == 1.0
    assert by_id["s2"].status == "absent"
    assert unrecognized == []
