import json
import asyncio
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pathlib import Path

from openai import AsyncOpenAI
from agents import Agent, Runner, set_default_openai_client, set_tracing_disabled, AgentOutputSchema
from dotenv import load_dotenv
from src.classes.response import BehavioralModel, CheckResultInterpretation

from src.model_checker.tool import ModelCheckerTool

from src.auth import get_current_user
from src.db import get_db, init_db
from src.auth import router as auth_router
from src.chats import router as chats_router

import httpx

load_dotenv()

from src.constants.llm_settings import MODEL, OPENAI_BASE_URL, MODEL_BUILDER_BASE_PROMPT, \
    CHECKOUT_INTERPRETER_BASE_PROMPT

# TODO убрать http_client (это для отладки)
http_client = httpx.AsyncClient(verify=False)

client = AsyncOpenAI(base_url=OPENAI_BASE_URL, http_client=http_client)
set_default_openai_client(client)
set_tracing_disabled(True)

model_builder_agent = Agent(
    name="ModelBuilder",
    instructions=MODEL_BUILDER_BASE_PROMPT,
    model=MODEL,
    output_type=AgentOutputSchema(BehavioralModel, strict_json_schema=False),
)
checkout_interpreter_agent = Agent(
    name="CheckResultInterpreter",
    instructions=CHECKOUT_INTERPRETER_BASE_PROMPT,
    model=MODEL,
    output_type=AgentOutputSchema(CheckResultInterpretation, strict_json_schema=False)
)

app = FastAPI(title="AI Agent Analyst")
init_db()

app.include_router(auth_router)
app.include_router(chats_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET", "DELETE"],
    allow_headers=["*"],
)

current_file = Path(__file__).resolve()
project_root = current_file.parent.parent
jar_absolute_path = str(project_root / "tla2tools.jar")

model_checker = ModelCheckerTool(
    tla_tools_jar=jar_absolute_path,
    timeout_sec=60,
    max_states=100000
)

class AskRequest(BaseModel):
    text: str
    chat_id: int | None = None


def model_checker_call(model) -> dict:
    if model.get("properties"):
        property_to_check = model["properties"][0]
        check = model_checker.check(model, property_to_check)
    else:
        check = {"status": "MODEL_INVALID", "message": "No properties to check"}
    return check


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/ask")
async def ask(req: AskRequest, db=Depends(get_db), user=Depends(get_current_user)):
    try:
        if req.chat_id is not None:
            chat = db.execute(
                "SELECT id FROM chats WHERE id = ? AND user = ?",
                (req.chat_id, user["id"]),
            ).fetchone()
            if chat is None:
                raise HTTPException(status_code=404, detail="Чат не найден")

        result = await Runner.run(model_builder_agent, req.text)

        model_obj = result.final_output_as(BehavioralModel)

        model_dict = model_obj.model_dump(by_alias=True, exclude_none=True)
        model_json = model_obj.model_dump_json(by_alias=True, exclude_none=True, indent=2)

        model_checker_response = await asyncio.to_thread(model_checker_call, model_dict)

        interpreter_prompt = (
            f"Исходный запрос: {req.text}\n"
            f"Модель: {model_json}\n"
            f"Результат проверки: {json.dumps(model_checker_response, ensure_ascii=False)}"
        )
        checkout_interpreter_result = await Runner.run(checkout_interpreter_agent, interpreter_prompt)
        interpretation_obj = checkout_interpreter_result.final_output_as(CheckResultInterpretation)
        interpretation = (
            f"{interpretation_obj.analysis.rstrip()}\n\n"
            "[Посмотреть модель](#model-viewer)"
        )
        response_data = {
            "model": model_obj.model_dump(by_alias=True, exclude_none=True),
            "check_result": model_checker_response,
            "interpretation": interpretation,
            "corrected_requirements": interpretation_obj.corrected_requirements,
        }

        message_time = datetime.now(timezone.utc).isoformat()

        if req.chat_id is not None:
            chat = db.execute(
                "SELECT id FROM chats WHERE id = ? AND user = ?",
                (req.chat_id, user["id"]),
            ).fetchone()
            if chat is None:
                raise HTTPException(status_code=404, detail="Чат не найден")
            chat_id = chat["id"]
        else:
            clean_text = req.text.strip()
            chat_name = clean_text.splitlines()[0][:50] if clean_text else "Новый чат"
            chat_cursor = db.execute(
                "INSERT INTO chats (user, name) VALUES (?, ?)",
                (user["id"], chat_name),
            )
            chat_id = chat_cursor.lastrowid

        db.execute(
            """
            INSERT INTO messages (
                chat,
                time,
                text,
                files,
                ai_response_text,
                ai_response_model
            )
            VALUES (?, ?, ?, '[]', ?, ?)
            """,
            (
                chat_id,
                message_time,
                req.text,
                interpretation,
                json.dumps(response_data["model"], ensure_ascii=False),
            ),
        )
        db.commit()
        response_data["chat_id"] = chat_id
        return response_data
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Ошибка при обработке запроса агентом: {str(e)}")
