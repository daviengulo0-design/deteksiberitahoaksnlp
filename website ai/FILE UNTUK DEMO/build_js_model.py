import json
import os

import joblib
import Sastrawi
from Sastrawi.StopWordRemover.StopWordRemoverFactory import StopWordRemoverFactory

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)

best = joblib.load(os.path.join(BASE, "model_hoaks.pkl"))
vec = best.named_steps["tfidf"]
clf = best.named_steps["clf"]

terms = [str(t) for t in vec.get_feature_names_out()]
idf = [float(x) for x in vec.idf_]
coef = [float(x) for x in clf.coef_[0]]
intercept = float(clf.intercept_[0])

sastrawi_dir = os.path.dirname(os.path.abspath(Sastrawi.__file__))
with open(os.path.join(sastrawi_dir, "Stemmer", "data", "kata-dasar.txt"),
          encoding="utf-8-sig") as f:
    kata_dasar = f.read()

stopwords = StopWordRemoverFactory().get_stop_words()

out = os.path.join(ROOT, "hoax-data.js")
with open(out, "w", encoding="utf-8") as f:
    f.write("/* dibuat otomatis oleh FILE UNTUK DEMO/build_js_model.py */\n")
    f.write("window.KATA_DASAR_TEXT=%s;\n" % json.dumps(kata_dasar, ensure_ascii=False))
    f.write("window.STOPWORDS_LIST=%s;\n" % json.dumps(stopwords, ensure_ascii=False))
    f.write("window.MODEL_TERMS=%s;\n" % json.dumps(terms, ensure_ascii=False))
    f.write("window.MODEL_IDF=%s;\n" % json.dumps(idf))
    f.write("window.MODEL_COEF=%s;\n" % json.dumps(coef))
    f.write("window.MODEL_INTERCEPT=%s;\n" % json.dumps(intercept))

print("ditulis:", out)
print("ukuran :", os.path.getsize(out), "bytes")
print("fitur  :", len(terms), "| intercept:", intercept)
