import os
import subprocess
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.auth import router as auth_router
from app.api.bills import router as bills_router
from app.api.customers import router as customers_router
from app.core.config import get_settings


settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
    if os.getenv("OWNER_USERNAME") and os.getenv("OWNER_PASSWORD"):
        subprocess.run([sys.executable, "-m", "app.scripts.create_owner"], check=True)
    yield


app = FastAPI(
    title="Tamkhuwa Traders API",
    version="1.0.0",
    docs_url="/docs",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

cors_origins = [origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if "*" in cors_origins else cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/v1")
app.include_router(customers_router, prefix="/api/v1")
app.include_router(bills_router, prefix="/api/v1")


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict):
        payload = exc.detail
        code = payload.get("code", "REQUEST_ERROR")
        message = payload.get("message", str(payload))
    else:
        code = "REQUEST_ERROR"
        message = str(exc.detail)
    return JSONResponse(status_code=exc.status_code, content={"error": {"code": code, "message": message}})


@app.get("/health")
def health():
    cloud_ready = bool(
        settings.message_provider.lower() == "cloud"
        and settings.whatsapp_cloud_token
        and settings.whatsapp_phone_number_id
        and settings.whatsapp_template_name
    )
    return {"status": "ok", "provider": settings.message_provider.lower(), "cloud_ready": cloud_ready}
