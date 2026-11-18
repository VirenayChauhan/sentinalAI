# Orchestrator image for hosts without a Docker daemon (Render, Koyeb, etc.).
# Build from the repo root: docker build -f orchestrator/Dockerfile .

FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONPATH=/app \
    SANDBOX_MODE=local \
    LLM_MODE=scripted

WORKDIR /app

COPY orchestrator/requirements.txt orchestrator/requirements.txt
COPY target/requirements.txt target/requirements.txt
RUN pip install -r orchestrator/requirements.txt -r target/requirements.txt

COPY orchestrator orchestrator
COPY target target

RUN mkdir -p target/data

EXPOSE 8000

CMD ["sh", "-c", "uvicorn orchestrator.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
