"""Each download holds exactly the three public files, and no flag in plain sight."""
import pathlib
import sys
import zipfile

arena = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(arena))
from make import DOWNLOADS, FLAGS, HANDOUTS

assert {p.stem for p in DOWNLOADS.glob("*.zip")} == set(FLAGS), "Downloads and flags differ. Run make.py"
for name, flag in FLAGS.items():
    files = {"challenge.py": HANDOUTS / name / "challenge.py", "output.json": HANDOUTS / name / "output.json",
             "toolkit.py": HANDOUTS / "toolkit.py"}
    with zipfile.ZipFile(DOWNLOADS / (name + ".zip")) as z:
        assert sorted(z.namelist()) == sorted(name + "/" + f for f in files), name
        for file, path in files.items():
            data = z.read(name + "/" + file)
            assert data == path.read_bytes().replace(b"\r\n", b"\n"), "%s is out of date. Run make.py" % name
            assert flag.encode() not in data, "%s gives its flag away" % name
