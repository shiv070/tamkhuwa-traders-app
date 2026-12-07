FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .

EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && if [ -n \"$OWNER_USERNAME\" ] && [ -n \"$OWNER_PASSWORD\" ]; then python -m app.scripts.create_owner; fi && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
