"""The space of bodies: 18 corner shapes (sex x age x weight) in one common bind pose, and the 26-bone skin weights.

Bind pose: legs straight down, arms 35 degrees off the body, elbows and fingers slightly bent, soles on y = 0.
The rotation of every bone in this pose is the same for all shapes (`BIND`), only joint positions differ.
"""
from __future__ import annotations

import os
from functools import lru_cache

import numpy as np
from scipy.spatial.transform import Rotation as R

import mh

BONES = [('hips', -1), ('spine', 0), ('chest', 1), ('neck', 2), ('head', 3), ('jaw', 4),
         ('shoulder.l', 2), ('upperarm.l', 6), ('forearm.l', 7), ('hand.l', 8), ('fingers.l', 9), ('thumb.l', 9),
         ('shoulder.r', 2), ('upperarm.r', 12), ('forearm.r', 13), ('hand.r', 14), ('fingers.r', 15), ('thumb.r', 15),
         ('thigh.l', 0), ('shin.l', 18), ('foot.l', 19), ('toes.l', 20),
         ('thigh.r', 0), ('shin.r', 22), ('foot.r', 23), ('toes.r', 24)]
BONE = {name: i for i, (name, _) in enumerate(BONES)}

SHAPES = [(sex, age, weight) for sex in ('male', 'female') for age in ('child', 'young', 'old') for weight in ('slim', 'average', 'heavy')]
SHAPE = {s: i for i, s in enumerate(SHAPES)}
MALE, FEMALE = SHAPE['male', 'young', 'average'], SHAPE['female', 'young', 'average']

ARM, ELBOW, WRIST, TOE_OUT = 35.0, 14.0, 4.0, 6.0


def raw(sex: str, age: str, weight: str) -> np.ndarray:
    """A morphed copy of the whole source mesh in the pose of the source."""
    v = mh.base().v.astype(np.float64).copy()
    for race, k in (('caucasian', 0.82), ('asian', 0.11), ('african', 0.07)):
        v += k * mh.target(f'macrodetails/{race}-{sex}-{age}')
    # The extremes of the source are clinical; streets are milder. Muscle follows sex a little.
    slim, heavy = {'slim': (0.8, 0), 'average': (0.12, 0.05), 'heavy': (0, 1.0)}[weight]
    muscle = {'male': 0.35, 'female': 0.0}[sex] if age != 'child' else 0.0
    for m, km in (('averagemuscle', 1 - muscle), ('maxmuscle', muscle)):
        for w, kw in (('minweight', slim), ('averageweight', 1 - slim - heavy), ('maxweight', heavy)):
            if km * kw > 0:
                v += km * kw * mh.target(f'macrodetails/universal-{sex}-{age}-{m}-{w}')
    if weight == 'heavy' and age != 'child':
        v += {'male': 0.5, 'female': 0.25}[sex] * mh.target('stomach/stomach-pregnant-incr')
    return v


def _frame(y: np.ndarray, x: np.ndarray) -> np.ndarray:
    """Columns = bone axes in model space; y is kept, x is made orthogonal to it."""
    y = y / np.linalg.norm(y)
    x = x - y * (x @ y)
    x /= np.linalg.norm(x)
    return np.stack([x, y, np.cross(x, y)], 1)


def bind_rotations() -> dict[str, np.ndarray]:
    """Bone name -> rotation from the canonical pose (arms hanging) to the bind pose."""
    out = {name: np.eye(3) for name, _ in BONES}
    for side, sign in (('l', -1), ('r', 1)):
        up = R.from_euler('z', sign * ARM, degrees=True)
        fore = up * R.from_euler('x', ELBOW, degrees=True)
        hand = fore * R.from_euler('x', WRIST, degrees=True)
        out[f'upperarm.{side}'] = up.as_matrix()
        out[f'forearm.{side}'] = fore.as_matrix()
        for n in ('hand', 'fingers', 'thumb'):
            out[f'{n}.{side}'] = hand.as_matrix()
    return out


BIND = bind_rotations()


def _pose(v: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Moves a source-pose mesh into the bind pose. Returns vertices and the 26 joint positions."""
    rig, w = mh.rig('game_engine'), mh.rig_weights('game_engine')
    j = lambda n: mh.joint(v, n)
    head = {b: j(d['head']['cube_name'].removeprefix('joint-')) if 'cube_name' in d['head'] else j('ground') for b, d in rig.items()}
    turn: dict[str, np.ndarray] = {b: np.eye(3) for b in rig}
    for side, sign in (('l', -1), ('r', 1)):
        hip, knee, ankle, ball = (j(f'{side}-{n}') for n in ('upper-leg', 'knee', 'ankle', 'foot-1'))
        x = np.array([1.0, 0, 0])
        turn[f'thigh_{side}'] = _frame(hip - knee, x).T
        turn[f'calf_{side}'] = _frame(knee - ankle, x).T
        d = (ball - ankle) * [1, 0, 1]
        yaw = R.from_euler('y', -sign * TOE_OUT, degrees=True).as_matrix()
        turn[f'foot_{side}'] = turn[f'ball_{side}'] = yaw @ _frame(np.array([0, 1.0, 0]), np.cross(d / np.linalg.norm(d), [0, 1.0, 0])).T
        shoulder, elbow, wrist = (j(f'{side}-{n}') for n in ('shoulder', 'elbow', 'hand'))
        hinge = np.cross(elbow - shoulder, wrist - elbow)
        turn[f'upperarm_{side}'] = BIND[f'upperarm.{side}'] @ _frame(shoulder - elbow, hinge).T
        turn[f'lowerarm_{side}'] = BIND[f'forearm.{side}'] @ _frame(elbow - wrist, hinge).T
        knuckle, index, pinky = (j(f'{side}-finger-{n}-1') for n in (3, 2, 5))
        # The thumb side (index) of a hanging hand looks forward, so across = -z.
        y = (wrist - knuckle) / np.linalg.norm(wrist - knuckle)
        hand = BIND[f'hand.{side}'] @ _frame(y, np.cross(y, pinky - index)).T
        turn[f'hand_{side}'] = hand
        for f, finger in enumerate(('index', 'middle', 'ring', 'pinky')):
            # Curl towards the palm (+x on the left hand, -x on the right) grows towards the little finger; the spread closes a little.
            for k, bend in enumerate((8 + 4 * f, 26 + 4 * f, 34 + 5 * f)):
                axis = BIND[f'hand.{side}'] @ np.array([0, 0, 1.0])
                spread = BIND[f'hand.{side}'] @ np.array([1.0, 0, 0])
                close = R.from_rotvec(np.radians((-4, 0, 3, 7)[f]) * spread)
                turn[f'{finger}_0{k + 1}_{side}'] = (R.from_rotvec(np.radians(-sign * bend) * axis) * close).as_matrix() @ hand
        for k in range(3):
            turn[f'thumb_0{k + 1}_{side}'] = R.from_rotvec(np.radians(-sign * (4, 8, 14)[k]) * (BIND[f'hand.{side}'] @ np.array([0, 0, 1.0]))).as_matrix() @ hand
    placed: dict[str, np.ndarray] = {}

    def place(b: str) -> np.ndarray:
        if b not in placed:
            parent = rig[b]['parent']
            placed[b] = head[b] if not parent or parent == 'Root' else place(parent) + turn[parent] @ (head[b] - head[parent])
        return placed[b]

    out, total = np.zeros_like(v), np.zeros(len(v))
    for b in rig:
        if b == 'Root':
            continue
        k = w[b]
        i = np.nonzero(k)[0]
        out[i] += k[i, None] * ((v[i] - head[b]) @ turn[b].T + place(b))
        total[i] += k[i]
    ok = total > 0
    out[ok] /= total[ok, None]
    out[~ok] = v[~ok]
    joints = np.zeros((len(BONES), 3))
    names = {'hips': 'pelvis', 'spine': 'spine_02', 'chest': 'spine_03', 'neck': 'neck_01', 'head': 'head'}
    for s in 'lr':
        names |= {f'shoulder.{s}': f'clavicle_{s}', f'upperarm.{s}': f'upperarm_{s}', f'forearm.{s}': f'lowerarm_{s}', f'hand.{s}': f'hand_{s}',
                  f'fingers.{s}': f'middle_01_{s}', f'thumb.{s}': f'thumb_01_{s}', f'thigh.{s}': f'thigh_{s}', f'shin.{s}': f'calf_{s}',
                  f'foot.{s}': f'foot_{s}', f'toes.{s}': f'ball_{s}'}
    for name, source in names.items():
        joints[BONE[name]] = place(source)
    # Hinge of the jaw: just in front of the ears.
    ear = v[np.unique(mh.base().groups['joint-head'])].mean(0)
    joints[BONE['jaw']] = np.array([0, j('mouth')[1] + 0.012, ear[2] - 0.012])
    floor = out[:13380, 1].min()
    out[:, 1] -= floor
    joints[:, 1] -= floor
    return out, joints


@lru_cache(maxsize=1)
def all_shapes() -> tuple[np.ndarray, np.ndarray]:
    """Vertices (18, 19158, 3) and joints (18, 26, 3) of the corner shapes in the bind pose."""
    path = f'{mh.CACHE}/shapes.npz'
    if os.path.exists(path) and os.path.getmtime(path) > os.path.getmtime(__file__):
        z = np.load(path)
        return z['v'], z['j']
    pairs = [_pose(raw(*s)) for s in SHAPES]
    v, j = np.stack([p[0] for p in pairs]), np.stack([p[1] for p in pairs])
    np.savez(path, v=v, j=j)
    return v, j


@lru_cache(maxsize=1)
def weights() -> np.ndarray:
    """(19158, 26) skin weights: the game rig of the source folded onto our bones, the jaw taken from the full rig."""
    game, full = mh.rig_weights('game_engine'), mh.rig_weights('default')
    out = np.zeros((19158, len(BONES)), dtype=np.float32)
    fold = {'pelvis': 'hips', 'spine_01': 'spine', 'spine_02': 'spine', 'spine_03': 'chest', 'neck_01': 'neck', 'head': 'head',
            'clavicle': 'shoulder', 'upperarm': 'upperarm', 'lowerarm': 'forearm', 'hand': 'hand', 'thumb': 'thumb',
            'index': 'fingers', 'middle': 'fingers', 'ring': 'fingers', 'pinky': 'fingers', 'thigh': 'thigh', 'calf': 'shin', 'foot': 'foot', 'ball': 'toes'}
    for bone, w in game.items():
        if bone == 'Root':
            continue
        if bone in fold:
            out[:, BONE[fold[bone]]] += w
        else:
            out[:, BONE[f'{fold[bone.split("_")[0]]}.{bone[-1]}']] += w
    jaw = sum(w for b, w in full.items() if b == 'jaw' or b.startswith(('tongue', 'oris05', 'oris06', 'oris07', 'special04')))
    jaw = np.clip(jaw, 0, 1) * out[:, BONE['head']]
    out[:, BONE['jaw']] = jaw
    out[:, BONE['head']] -= jaw
    # Helper points without weights follow the hips.
    out[out.sum(1) < 1e-6, 0] = 1
    return out / out.sum(1, keepdims=True)


def height(v: np.ndarray) -> float:
    return float(v[:13380, 1].max())
