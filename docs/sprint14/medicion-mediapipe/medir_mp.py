import glob, os, sys, time
import numpy as np
from PIL import Image, ImageOps
import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
modelo, banco = sys.argv[1], sys.argv[2]
opts = vision.ImageSegmenterOptions(base_options=mpp.BaseOptions(model_asset_path=modelo), output_category_mask=True)
seg = vision.ImageSegmenter.create_from_options(opts)
for f in sorted(glob.glob(os.path.join(banco, "..", "..", "people", "*.jpg"))):
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    datos = np.ascontiguousarray(np.asarray(im))
    t = time.time()
    res = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=datos))
    dt = time.time() - t
    cat = res.category_mask.numpy_view().copy()
    nombre = os.path.basename(f)[:8]
    np.save(os.path.join(banco, f"{nombre}-mediapipe.npy"), cat.astype(np.uint8))
    print(nombre, cat.shape, np.unique(cat), f"{dt:.2f}s")
