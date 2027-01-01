"""Loads a challenge the way a player would: the public data and the public source, nothing else."""
import importlib.util
import json
import pathlib
import sys

HANDOUTS = pathlib.Path(__file__).resolve().parent.parent / "handouts"
sys.path.insert(0, str(HANDOUTS))


def load(challenge_id):
    return json.loads((HANDOUTS / challenge_id / "output.json").read_text(encoding="utf-8"))


def source(challenge_id):
    """The challenge's own code, for its public helper functions."""
    spec = importlib.util.spec_from_file_location("challenge", HANDOUTS / challenge_id / "challenge.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module
