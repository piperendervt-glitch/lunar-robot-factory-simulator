1. Python 3.12、NumPy 2.4.4、SciPy 1.17.1、OpenCV 4.11.0、Pillow 12.2.0 を使います。
2. ルートで `python tools/lander/laminates.py` を実行すると、荷箱32面と荷台用の傾きと局所的な高さ、白タンクの縫い目と口元の傾きを焼きます。圧縮後の縁と中央の差を検査し、金箔・銅帯・天板・遮熱布と一緒に `src/cargo-lander-weave.mjs` に保存します。
3. `node build.mjs` と `node build.mjs --qa` で反映し、`node tests/lander85.mjs` で布の割り付け、反射率、重なり、白タンクの縫い目と両端、ふた、縁、輪郭、荷下ろしを検査します。
