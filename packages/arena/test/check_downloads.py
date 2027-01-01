"""Each download holds exactly the public files, and no flag in plain sight."""
import pathlib
import sys
import zipfile

arena = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(arena))
from make import DOWNLOADS, FLAGS, HANDOUTS, STARTER

assert {p.stem for p in DOWNLOADS.glob("*.zip")} == set(FLAGS), "Downloads and flags differ. Run make.py"
for name, flag in FLAGS.items():
    files = {"challenge.py": (HANDOUTS / name / "challenge.py").read_bytes(),
             "output.json": (HANDOUTS / name / "output.json").read_bytes(),
             "toolkit.py": (HANDOUTS / "toolkit.py").read_bytes(), "attack.py": STARTER.encode()}
    with zipfile.ZipFile(DOWNLOADS / (name + ".zip")) as z:
        assert sorted(z.namelist()) == sorted(name + "/" + f for f in files), name
        for file, content in files.items():
            data = z.read(name + "/" + file)
            assert data == content.replace(b"\r\n", b"\n"), "%s is out of date. Run make.py" % name
            assert flag.encode() not in data, "%s gives its flag away" % name

# The starter file must run as it is, for every challenge.
import subprocess
import tempfile
with tempfile.TemporaryDirectory() as folder:
    for name in FLAGS:
        zipfile.ZipFile(DOWNLOADS / (name + ".zip")).extractall(folder)
        subprocess.run([sys.executable, "attack.py"], cwd=pathlib.Path(folder) / name, check=True, stdout=subprocess.DEVNULL)
