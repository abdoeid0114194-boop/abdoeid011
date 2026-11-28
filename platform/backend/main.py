from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os
import httpx

app = FastAPI(
    title="NEXUS STUDY AI — FastAPI Gateway",
    version="1.0.0",
    description="API Gateway bridging Android/Web clients with NEXUS AI Core and Multi-Model Router."
)


class NexusAdapter:
    def __init__(self) -> None:
        self.base_url = os.getenv("NEXUS_ENGINE_URL", "").strip()
        self.api_key = os.getenv("NEXUS_ENGINE_API_KEY", "").strip()

    async def health(self) -> dict:
        if not self.base_url:
            return {
                "status": "offline",
                "reason": "NEXUS_ENGINE_URL is not configured.",
            }
        try:
            async with httpx.AsyncClient(timeout=2.0) as client:
                r = await client.get(f"{self.base_url.rstrip('/')}/health")
                return {"status": "connected" if r.status_code == 200 else "offline", "code": r.status_code}
        except Exception as exc:
            return {"status": "offline", "reason": str(exc)}


adapter = NexusAdapter()


class ExplainRequest(BaseModel):
    lesson_id: str | None = None
    question: str
    mode: str = "egyptian"


@app.get("/api/v1/health")
async def get_health():
    return {
        "service": "nexus-study-ai-fastapi",
        "nexus_adapter": await adapter.health(),
    }


@app.post("/api/v1/ai/explain")
async def explain_lesson(payload: ExplainRequest):
    health = await adapter.health()
    if health["status"] != "connected":
        raise HTTPException(
            status_code=503,
            detail="NEXUS Core Engine is offline. Route through configured external fallback policy."
        )
    return {"status": "ok", "mode": payload.mode, "question": payload.question}
