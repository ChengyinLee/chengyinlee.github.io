# Rebuilding the anatomy data

These scripts turn one public CT case into the files in `assets/anatomy/`. The website does not need them to run.

```bash
pip install nibabel numpy scipy scikit-image fast-simplification pillow
mkdir -p out
python grab.py s0763   # download only this case from Zenodo (64 MB unpacked)
python vol.py          # group the 104 labels into organs
python mesh.py         # out/organs.bin: surfaces for the 3D view
python img.py 215      # out/ct.webp, labels.webp, slice.webp, slice.json
```

`area1.webp` to `area3.webp`, `still.webp` and `images/share.jpg` are screenshots of the finished page.
Source and licence: `assets/anatomy/CREDITS.txt`.
