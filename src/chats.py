import json
import shutil
from datetime import datetime, timezone
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
)
from pydantic import BaseModel

from src.auth import get_current_user
from src.db import DATA_DIR, get_db

router = APIRouter(prefix="/api/chats", tags=["chats"])


class ChatCreate(BaseModel):
    name: str


def get_owned_chat(chat_id: int, user_id: int, db):
    chat = db.execute(
        "SELECT * FROM chats WHERE id = ? AND user = ?",
        (chat_id, user_id),
    ).fetchone()

    if chat is None:
        raise HTTPException(status_code=404, detail="Чат не найден")

    return chat


def message_to_dict(message) -> dict:
    result = dict(message)
    result["files"] = json.loads(result["files"])
    return result


@router.post("")
def create_chat(
    data: ChatCreate,
    db=Depends(get_db),
    user=Depends(get_current_user),
):
    cursor = db.execute(
        "INSERT INTO chats (user, name) VALUES (?, ?)",
        (user["id"], data.name),
    )
    db.commit()

    return {
        "id": cursor.lastrowid,
        "user": user["id"],
        "name": data.name,
    }


@router.get("")
def get_chats(
    db=Depends(get_db),
    user=Depends(get_current_user),
):
    chats = db.execute(
        "SELECT id, user, name FROM chats WHERE user = ?",
        (user["id"],),
    ).fetchall()

    return [dict(chat) for chat in chats]


@router.get("/{chat_id}")
def get_chat_history(
    chat_id: int,
    db=Depends(get_db),
    user=Depends(get_current_user),
):
    chat = get_owned_chat(chat_id, user["id"], db)

    messages = db.execute(
        """
        SELECT *
        FROM messages
        WHERE chat = ?
        ORDER BY time, id
        """,
        (chat_id,),
    ).fetchall()

    return {
        "id": chat["id"],
        "user": chat["user"],
        "name": chat["name"],
        "messages": [
            message_to_dict(message)
            for message in messages
        ],
    }


@router.delete("/{chat_id}")
def delete_chat(
    chat_id: int,
    db=Depends(get_db),
    user=Depends(get_current_user),
):
    get_owned_chat(chat_id, user["id"], db)

    db.execute("DELETE FROM messages WHERE chat = ?", (chat_id,))
    db.execute("DELETE FROM chats WHERE id = ?", (chat_id,))
    db.commit()

    upload_dir = DATA_DIR / "uploads" / str(chat_id)
    if upload_dir.exists():
        shutil.rmtree(upload_dir)

    return {"id": chat_id}


@router.post("/{chat_id}/messages")
async def create_message(
    chat_id: int,
    text: str = Form(...),
    files: list[UploadFile] | None = File(default=None),
    db=Depends(get_db),
    user=Depends(get_current_user),
):
    get_owned_chat(chat_id, user["id"], db)

    # История до текущего сообщения.
    previous_messages = db.execute(
        """
        SELECT *
        FROM messages
        WHERE chat = ?
        ORDER BY time, id
        """,
        (chat_id,),
    ).fetchall()

    history_for_llm = [
        message_to_dict(message)
        for message in previous_messages
    ]

    message_time = datetime.now(timezone.utc).isoformat()

    cursor = db.execute(
        """
        INSERT INTO messages (
            chat,
            time,
            text,
            files,
            ai_response_text,
            ai_response_model
        )
        VALUES (?, ?, ?, '[]', NULL, NULL)
        """,
        (chat_id, message_time, text),
    )

    message_id = cursor.lastrowid

    upload_dir = (
        DATA_DIR
        / "uploads"
        / str(chat_id)
        / str(message_id)
    )
    upload_dir.mkdir(parents=True, exist_ok=True)

    saved_files = []

    # Содержимое текущих вложений для будущего LLM-запроса.
    files_for_llm = []

    for upload in files or []:
        content = await upload.read()
        stored_name = uuid4().hex
        file_path = upload_dir / stored_name

        file_path.write_bytes(content)

        saved_files.append({
            "name": upload.filename or "file",
            "stored_name": stored_name,
            "content_type": upload.content_type,
        })

        files_for_llm.append({
            "name": upload.filename or "file",
            "content_type": upload.content_type,
            "content": content,  # bytes
        })

        await upload.close()

    db.execute(
        "UPDATE messages SET files = ? WHERE id = ?",
        (json.dumps(saved_files), message_id),
    )
    db.commit()

    message = db.execute(
        "SELECT * FROM messages WHERE id = ?",
        (message_id,),
    ).fetchone()

    return message_to_dict(message)
