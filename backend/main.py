"""Study Buddy backend — FastAPI app.

Endpoints:
  POST   /api/materials            upload study-material images -> extract text, build context
  GET    /api/materials            list materials
  GET    /api/materials/{id}       material detail (includes extracted text)
  DELETE /api/materials/{id}       remove a material
  POST   /api/materials/{id}/quiz  generate a quiz from the material
  GET    /api/materials/{id}/quizzes  previously generated quizzes
  GET    /api/materials/{id}/chat  chat history
  POST   /api/materials/{id}/chat  ask a doubt
  DELETE /api/materials/{id}/chat  clear chat history
"""

from pathlib import Path

import anthropic
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import ai
import database as db

app = FastAPI(title="Study Buddy API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    db.init_db()


MAX_IMAGES = 20
MAX_IMAGE_BYTES = 20 * 1024 * 1024


def _handle_ai_error(e: Exception) -> HTTPException:
    if isinstance(e, anthropic.AuthenticationError) or "authentication method" in str(e):
        return HTTPException(401, "Anthropic API key is missing or invalid. Set ANTHROPIC_API_KEY on the server.")
    if isinstance(e, anthropic.RateLimitError):
        return HTTPException(429, "The AI service is rate-limited right now. Please try again in a minute.")
    if isinstance(e, anthropic.APIStatusError):
        return HTTPException(502, f"AI service error ({e.status_code}). Please try again.")
    if isinstance(e, anthropic.APIConnectionError):
        return HTTPException(502, "Could not reach the AI service. Check the server's network connection.")
    return HTTPException(500, str(e))


@app.post("/api/materials")
async def upload_material(
    files: list[UploadFile] = File(...),
    title: str = Form(""),
    subject: str = Form(""),
):
    if not files:
        raise HTTPException(400, "Upload at least one image.")
    if len(files) > MAX_IMAGES:
        raise HTTPException(400, f"At most {MAX_IMAGES} images per upload.")

    images: list[tuple[bytes, str]] = []
    for f in files:
        media_type = f.content_type or ""
        if media_type == "image/jpg":
            media_type = "image/jpeg"
        if media_type not in ai.SUPPORTED_MEDIA_TYPES:
            raise HTTPException(400, f"'{f.filename}' is not a supported image (use JPEG, PNG, GIF, or WebP).")
        data = await f.read()
        if len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(400, f"'{f.filename}' is too large (max 20 MB).")
        images.append((data, media_type))

    try:
        result = ai.extract_from_images(images)
    except Exception as e:
        raise _handle_ai_error(e)

    material_id = db.create_material(
        title=title.strip() or result["suggested_title"],
        subject=subject.strip() or result["suggested_subject"],
        extracted_text=result["extracted_text"],
        summary=result["summary"],
        page_count=len(images),
    )
    return db.get_material(material_id)


@app.get("/api/materials")
def get_materials():
    return db.list_materials()


@app.get("/api/materials/{material_id}")
def get_material(material_id: int):
    material = db.get_material(material_id)
    if not material:
        raise HTTPException(404, "Material not found.")
    return material


@app.delete("/api/materials/{material_id}")
def remove_material(material_id: int):
    if not db.delete_material(material_id):
        raise HTTPException(404, "Material not found.")
    return {"ok": True}


class QuizRequest(BaseModel):
    num_questions: int = Field(default=5, ge=1, le=20)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    question_types: list[str] = Field(default=["multiple_choice", "true_false"])


@app.post("/api/materials/{material_id}/quiz")
def make_quiz(material_id: int, req: QuizRequest):
    material = db.get_material(material_id)
    if not material:
        raise HTTPException(404, "Material not found.")
    valid_types = {"multiple_choice", "true_false", "short_answer"}
    types = [t for t in req.question_types if t in valid_types] or ["multiple_choice"]

    try:
        questions = ai.generate_quiz(material, req.num_questions, req.difficulty, types)
    except Exception as e:
        raise _handle_ai_error(e)

    config = {"num_questions": req.num_questions, "difficulty": req.difficulty, "question_types": types}
    quiz_id = db.create_quiz(material_id, config, questions)
    return {"id": quiz_id, "material_id": material_id, "config": config, "questions": questions}


@app.get("/api/materials/{material_id}/quizzes")
def get_quizzes(material_id: int):
    if not db.get_material(material_id):
        raise HTTPException(404, "Material not found.")
    return db.list_quizzes(material_id)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)


@app.get("/api/materials/{material_id}/chat")
def chat_history(material_id: int):
    if not db.get_material(material_id):
        raise HTTPException(404, "Material not found.")
    return db.get_chat_history(material_id)


@app.post("/api/materials/{material_id}/chat")
def ask_doubt(material_id: int, req: ChatRequest):
    material = db.get_material(material_id)
    if not material:
        raise HTTPException(404, "Material not found.")

    history = db.get_chat_history(material_id)
    try:
        answer = ai.answer_doubt(material, history, req.question)
    except Exception as e:
        raise _handle_ai_error(e)

    db.add_chat_message(material_id, "user", req.question)
    db.add_chat_message(material_id, "assistant", answer)
    return {"answer": answer}


@app.delete("/api/materials/{material_id}/chat")
def reset_chat(material_id: int):
    if not db.get_material(material_id):
        raise HTTPException(404, "Material not found.")
    db.clear_chat_history(material_id)
    return {"ok": True}


# Serve the built frontend (production mode) if it exists.
_dist = Path(__file__).parent.parent / "frontend" / "dist"
if _dist.is_dir():
    app.mount("/", StaticFiles(directory=_dist, html=True), name="frontend")
