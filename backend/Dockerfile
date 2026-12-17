FROM python:3.11-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-hin poppler-utils \
    && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --upgrade pip && pip install --no-cache-dir -r requirements.txt && python -c "import psycopg2; print('psycopg2', psycopg2.__version__)"
COPY . .

EXPOSE 8000
CMD ["sh", "-c", "python -c 'import psycopg2; print(\"psycopg2 available\")' && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
