"""Builds every Arena challenge: python packages/arena/make.py [id ...]

SPOILERS: this file holds every flag. Players should not read it, or the solutions folder.
Writes handouts/<id>/output.json, the downloads in apps/web/public/arena, and src/flags.ts.
"""
import hashlib
import importlib.util
import json
import pathlib
import random
import sys
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
HANDOUTS = HERE / "handouts"
DOWNLOADS = HERE.parent.parent / "apps" / "web" / "public" / "arena"
sys.path.insert(0, str(HANDOUTS))

FLAGS = {
    "old-shift": "cq{first_tremor_felt}",
    "one-byte": "cq{256_keys_is_not_many}",
    "clockwork": "cq{two_letters_wind_it_back}",
    "pocket-rsa": "cq{small_primes_fall_first}",
    "two-strangers": "cq{counted_all_the_way_up}",
    "said-twice": "cq{never_reuse_a_nonce}",
    "no-padding": "cq{just_a_cube_root}",
    "close-neighbours": "cq{fermat_was_here}",
    "missing-noise": "cq{the_noise_was_the_lock}",
    "one-time-only": "cq{one_time_means_once}",
    "quantum-echo": "cq{fractions_finish_shor}",
    "first-reduction": "cq{short_vectors_talk}",
    "same-mask": "cq{fresh_masks_every_time}",
    "downhill-only": "cq{checksums_point_uphill}",
    "hidden-mirror": "cq{simon_says_xor}",
    "slow-division": "cq{the_clock_was_listening}",
    "only-the-failures": "cq{failures_point_at_the_key}",
    "no-second-thoughts": "cq{rejection_was_protection}",
    "needle-in-a-code": "cq{guess_where_it_is_not}",
    "short-nonces": "cq{32_missing_bits_are_plenty}",
    "listening-in": "cq{every_bit_costs_power}",
    "shape-of-a-secret": "cq{the_box_has_corners}",
    "chain-reaction": "cq{one_cheap_rng_broke_it_all}",
    "both-locks": "cq{hybrid_means_break_both}",
    "few-too-many": "cq{few_means_few}",
}


def main():
    wanted = sys.argv[1:] or list(FLAGS)
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    for name in wanted:
        spec = importlib.util.spec_from_file_location(name, HANDOUTS / name / "challenge.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        data = module.make(FLAGS[name], random.Random("cipherquake-arena/" + name))
        text = json.dumps(data, separators=(",", ":"))
        (HANDOUTS / name / "output.json").write_bytes(text.encode() + b"\n")
        with zipfile.ZipFile(DOWNLOADS / (name + ".zip"), "w", zipfile.ZIP_DEFLATED) as z:
            for file in (HANDOUTS / name / "challenge.py", HANDOUTS / name / "output.json", HANDOUTS / "toolkit.py"):
                info = zipfile.ZipInfo(name + "/" + file.name, (2027, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, file.read_bytes().replace(b"\r\n", b"\n"))
        print("%-20s %8d bytes" % (name, len(text)))
    lines = ["  '%s': '%s'," % (k, hashlib.sha256(v.encode()).hexdigest()) for k, v in FLAGS.items()]
    (HERE / "src" / "flags.ts").write_bytes(
        ("/** SHA-256 of each flag. Written by make.py. */\nexport const flagHashes: Readonly<Record<string, string>> = {\n"
         + "\n".join(lines) + "\n}\n").encode())


if __name__ == "__main__":
    main()
