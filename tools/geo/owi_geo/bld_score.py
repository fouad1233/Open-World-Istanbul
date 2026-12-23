"""How wrong are the estimated floors? Hides known buildings, estimates them from the rest and compares."""
from __future__ import annotations

import numpy as np

from .bld_heights import Known, Setting, blocks_of, known_floors, predict, teach

FOLDS = 5


def _row(name: str, guess: np.ndarray, median: np.ndarray, true: np.ndarray) -> None:
    ours, base = np.abs(guess - true), np.abs(median - true)
    print(f"    {name:<30}{len(true):>7,}   {ours.mean():5.2f} floors, {np.mean(ours <= 1):4.0%} within one, bias {np.mean(guess - true):+5.2f}   |  median {base.mean():5.2f}, {np.mean(base <= 1):4.0%}", flush=True)


def hold_out(s: Setting, mapped: np.ndarray, municipality: np.ndarray) -> None:
    """
    Three tests, from easy to hard: scattered houses (neighbours stay known), whole square kilometres, whole
    municipalities. "Surveyed" and "single tags" tell apart quarters where most houses are known from the rest.
    """
    floors, use = known_floors(s, mapped)
    floors = np.maximum(floors, 1)
    true = np.round(floors[use])
    share = Known(s, floors, use).share[use]
    rng = np.random.default_rng(7)
    blocks = np.unique(blocks_of(s.xz[use]), return_inverse=True)[1]
    towns, town = np.unique(municipality[use], return_inverse=True)
    by_size = np.argsort(np.argsort(-np.bincount(town)))
    tests = {
        "scattered houses hidden": rng.integers(0, FOLDS, len(use)),
        "square kilometres hidden": rng.integers(0, FOLDS, blocks.max() + 1)[blocks],
        "whole municipalities hidden": by_size[town] % FOLDS,
    }
    for name, fold in tests.items():
        guess, median = np.zeros(len(use)), np.zeros(len(use))
        for f in range(FOLDS):
            hidden = fold == f
            known = Known(s, floors, use[~hidden])
            guess[hidden] = np.maximum(np.round(predict(known, teach(known), use[hidden])), 1)
            median[hidden] = np.median(floors[use[~hidden]])
        print(f"  {name}")
        low = true <= 20
        for label, rows in (("all", low | True), ("up to 20 floors", low), ("surveyed quarters, to 20", low & (share > 0.3)), ("single tags, to 20", low & (share <= 0.3)), ("over 20 floors", ~low)):
            _row(label, guess[rows], median[rows], true[rows])
        if name != "square kilometres hidden":
            for t in np.argsort(by_size)[:26]:
                rows = (town == t) & low
                if rows.sum() >= 60:
                    _row(f"  {towns[t]}", guess[rows], median[rows], true[rows])
