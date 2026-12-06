import glob, os, sys, json
import numpy as np
from PIL import Image, ImageOps
import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
modelo, banco = sys.argv[1], sys.argv[2]
det = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=modelo)))
out = {}
for f in sorted(glob.glob(os.path.join(banco, "..", "..", "people", "*.jpg"))):
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(im))))
    n = os.path.basename(f)[:8]
    if not r.pose_landmarks: out[n] = None; continue
    lm = r.pose_landmarks[0]
    # 23 y 24: caderas
    out[n] = {"cadera_y": (lm[23].y + lm[24].y) / 2 * im.height, "visible": min(lm[23].visibility, lm[24].visibility)}
print(json.dumps(out))
json.dump(out, open(os.path.join(banco, "caderas.json"), "w"))
