FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    MYANMAR_TTS_PRELOAD=nara

WORKDIR /app

COPY pyproject.toml ./
COPY myanmar_tts ./myanmar_tts
COPY nara ./nara
COPY recap ./recap

RUN pip install . \
 && pip install "misaki==0.9.4" "phonemizer-fork==3.3.2" "espeakng-loader==0.2.4" \
 && pip install "f5-myanmar-tts==0.2.1" soundfile

ENV NARA_MODEL_DIR=/models/nara

EXPOSE 8000
VOLUME ["/models", "/app/.cache"]

CMD ["myanmar-tts", "serve", "--host", "0.0.0.0", "--port", "8000"]
