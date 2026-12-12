FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --upgrade pip && pip install --no-cache-dir -r requirements.txt && python -c "import psycopg2; print('psycopg2', psycopg2.__version__)"
COPY . .

EXPOSE 8000
CMD ["sh", "-c", "python -c 'import psycopg2; print(\"psycopg2 available\")' && alembic upgrade head && if [ -n \"$OWNER_USERNAME\" ] && [ -n \"$OWNER_PASSWORD\" ]; then python -m app.scripts.create_owner; fi && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
