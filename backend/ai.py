"""All Claude API interactions: image text extraction, quiz generation, doubt answering."""

import base64
import json

import anthropic

MODEL = "claude-opus-4-8"

_client: anthropic.Anthropic | None = None


def get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from environment
    return _client


SUPPORTED_MEDIA_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}

EXTRACTION_PROMPT = """These are photos of study material (book pages, notes, worksheets, etc.) uploaded by a parent to help their child study.

Carefully read every image and produce two things:

1. EXTRACTED_TEXT: A faithful, complete transcription of all the study content in the images, in reading order. Preserve headings, definitions, formulas, lists, tables (as markdown), diagrams (describe them briefly in [brackets]), and example problems. Fix obvious OCR-style artifacts from photo quality, but do not add content that isn't there.

2. SUMMARY: A 2-4 sentence plain-language summary of what this material covers, suitable for showing on a card in a study app.

Respond with the transcription and summary in the JSON structure requested."""

EXTRACTION_SCHEMA = {
    "type": "object",
    "properties": {
        "extracted_text": {
            "type": "string",
            "description": "Complete markdown transcription of the study material",
        },
        "summary": {
            "type": "string",
            "description": "2-4 sentence summary of what the material covers",
        },
        "suggested_title": {
            "type": "string",
            "description": "A short descriptive title for this material, e.g. 'Photosynthesis - Chapter 7'",
        },
        "suggested_subject": {
            "type": "string",
            "description": "The school subject, e.g. 'Biology', 'Mathematics', 'History'",
        },
    },
    "required": ["extracted_text", "summary", "suggested_title", "suggested_subject"],
    "additionalProperties": False,
}


def extract_from_images(images: list[tuple[bytes, str]]) -> dict:
    """Read study-material photos and return extracted text, summary, and suggested metadata.

    images: list of (raw bytes, media_type) tuples.
    """
    content = []
    for data, media_type in images:
        content.append(
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": media_type,
                    "data": base64.standard_b64encode(data).decode("utf-8"),
                },
            }
        )
    content.append({"type": "text", "text": EXTRACTION_PROMPT})

    response = get_client().messages.create(
        model=MODEL,
        max_tokens=16000,
        thinking={"type": "adaptive"},
        messages=[{"role": "user", "content": content}],
        output_config={"format": {"type": "json_schema", "schema": EXTRACTION_SCHEMA}},
    )
    return _parse_json_response(response)


QUIZ_SCHEMA = {
    "type": "object",
    "properties": {
        "questions": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "question": {"type": "string"},
                    "type": {
                        "type": "string",
                        "enum": ["multiple_choice", "true_false", "short_answer"],
                    },
                    "options": {
                        "type": "array",
                        "items": {"type": "string"},
                        "description": "4 options for multiple_choice, ['True','False'] for true_false, [] for short_answer",
                    },
                    "correct_answer": {"type": "string"},
                    "explanation": {
                        "type": "string",
                        "description": "Kid-friendly explanation of why this is the answer",
                    },
                },
                "required": ["question", "type", "options", "correct_answer", "explanation"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["questions"],
    "additionalProperties": False,
}


def generate_quiz(material: dict, num_questions: int, difficulty: str, question_types: list[str]) -> list[dict]:
    """Generate a quiz from a stored material's extracted text."""
    types_desc = ", ".join(question_types)
    prompt = f"""You are helping a child prepare for a school test.

Below is the study material they are working from:

<study_material>
{material["extracted_text"]}
</study_material>

Create a quiz with exactly {num_questions} questions based ONLY on this material.
- Difficulty: {difficulty}
- Question types to use: {types_desc}
- For multiple_choice questions, give exactly 4 options with plausible distractors.
- For true_false questions, options must be exactly ["True", "False"] and correct_answer "True" or "False".
- For short_answer questions, options must be an empty array and correct_answer a concise model answer.
- The correct_answer for multiple_choice must exactly match one of the options.
- Write clear, age-appropriate questions that test understanding, not just memorization.
- Every question needs a friendly, encouraging explanation of the correct answer."""

    response = get_client().messages.create(
        model=MODEL,
        max_tokens=16000,
        thinking={"type": "adaptive"},
        messages=[{"role": "user", "content": prompt}],
        output_config={"format": {"type": "json_schema", "schema": QUIZ_SCHEMA}},
    )
    return _parse_json_response(response)["questions"]


TUTOR_SYSTEM_TEMPLATE = """You are a patient, encouraging tutor helping a school-age child understand their study material. A parent has uploaded this material for the child to study:

<study_material>
Title: {title}
Subject: {subject}

{extracted_text}
</study_material>

Guidelines:
- Answer the child's questions clearly and simply, at a level a school student can understand.
- Ground your answers in the study material when the question relates to it.
- You MAY go beyond the uploaded material when it helps understanding — related background, real-world examples, analogies, or answering questions the material doesn't cover. When you do, it's fine; just keep it accurate and age-appropriate.
- Use short paragraphs, simple words, and examples. Emojis are welcome in moderation.
- If the child seems stuck, break the idea into smaller steps rather than just giving the answer.
- Be warm and encouraging. Never make the child feel bad for not knowing something.
- Stay on the topic of learning and schoolwork."""


def answer_doubt(material: dict, history: list[dict], question: str) -> str:
    """Answer a child's question, grounded in the material but free to go beyond it."""
    system = [
        {
            "type": "text",
            "text": TUTOR_SYSTEM_TEMPLATE.format(
                title=material["title"],
                subject=material["subject"] or "General",
                extracted_text=material["extracted_text"],
            ),
            "cache_control": {"type": "ephemeral"},
        }
    ]
    messages = [{"role": m["role"], "content": m["content"]} for m in history]
    messages.append({"role": "user", "content": question})

    response = get_client().messages.create(
        model=MODEL,
        max_tokens=16000,
        thinking={"type": "adaptive"},
        system=system,
        messages=messages,
    )
    return next((b.text for b in response.content if b.type == "text"), "")


def _parse_json_response(response) -> dict:
    if response.stop_reason == "refusal":
        raise RuntimeError("The AI declined to process this content.")
    text = next((b.text for b in response.content if b.type == "text"), None)
    if text is None:
        raise RuntimeError("No text content in AI response.")
    return json.loads(text)
