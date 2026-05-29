import os
import uuid
import json
import logging
from pathlib import Path

from fastapi import APIRouter, File, UploadFile, HTTPException, Body, BackgroundTasks
from fastapi.responses import FileResponse

from app.core.config import settings
from app.modules.list.schemas import ExportPayload, TemplatePayload
from app.modules.list.converter import convert_to_pdf, get_libreoffice_command
from app.modules.list.pdf_editor import apply_overlays_and_fields
from app.modules.list.temp_storage import clean_temp_storage

logger = logging.getLogger("list_module_api")

router = APIRouter(prefix="/api/list", tags=["list"])

@router.get("/health")
async def health():
    """Checks the health of the API and LibreOffice installation."""
    libreoffice_bin = get_libreoffice_command()
    libreoffice_installed = False
    
    if os.path.exists(libreoffice_bin) or libreoffice_bin in ["libreoffice", "soffice"]:
        libreoffice_installed = True
        
    return {
        "status": "ok",
        "version": "1.0.0",
        "libreoffice": {
            "installed": libreoffice_installed,
            "path": libreoffice_bin
        }
    }

@router.post("/upload")
async def upload_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...)
):
    """
    Receives a document file (.pdf, .docx, .xlsx), runs safety size checks,
    converts it to PDF if needed, and schedules a storage cleanup task.
    """
    background_tasks.add_task(clean_temp_storage)
    
    ext = Path(file.filename).suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Tipo de archivo no soportado. Formatos válidos: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )
        
    file_id = str(uuid.uuid4())
    temp_save_name = f"{file_id}{ext}"
    temp_save_path = settings.UPLOAD_DIR / temp_save_name
    
    try:
        content = await file.read()
        if len(content) > settings.MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"El archivo excede el límite máximo de {settings.MAX_FILE_SIZE / (1024*1024):.1f} MB."
            )
            
        temp_save_path.write_bytes(content)
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        logger.error(f"Error saving uploaded file: {e}")
        raise HTTPException(status_code=500, detail="Error interno al guardar el archivo.")
        
    try:
        pdf_path = convert_to_pdf(temp_save_path)
        # Delete original DOCX/XLSX file immediately after successful conversion to PDF
        if temp_save_path.exists() and temp_save_path != pdf_path:
            temp_save_path.unlink()
    except Exception as e:
        if temp_save_path.exists():
            temp_save_path.unlink()
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=f"Error durante el proceso de conversión: {str(e)}")
        
    return {
        "file_id": file_id,
        "original_name": file.filename,
        "pdf_name": pdf_path.name,
        "pdf_url": f"/api/list/pdf/{pdf_path.name}"
    }

@router.get("/pdf/{filename}")
async def serve_pdf(filename: str):
    """Serves the uploaded or converted PDF document securely."""
    pdf_path = settings.UPLOAD_DIR / filename
    if not pdf_path.exists() or pdf_path.suffix.lower() != ".pdf":
        raise HTTPException(status_code=404, detail="Archivo PDF no encontrado.")
        
    return FileResponse(
        str(pdf_path),
        media_type="application/pdf",
        filename=filename
    )

@router.post("/export")
async def export_pdf(
    background_tasks: BackgroundTasks,
    payload: ExportPayload = Body(...)
):
    """
    Stamps user-configured inputs and overlays onto the original PDF.
    Returns the edited PDF file directly.
    """
    background_tasks.add_task(clean_temp_storage)
    
    try:
        output_pdf_path = apply_overlays_and_fields(
            source_pdf_name=payload.pdf_name,
            fields=payload.fields,
            overlays=payload.overlays
        )
        
        # Add task to delete the file after the response is completed
        background_tasks.add_task(lambda path: Path(path).unlink(missing_ok=True), str(output_pdf_path))
        
        return FileResponse(
            str(output_pdf_path),
            media_type="application/pdf",
            filename="documento_editado.pdf"
        )
    except FileNotFoundError as e:
        logger.error(f"Export failed, file not found: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Export failed due to unexpected error: {e}")
        raise HTTPException(status_code=500, detail=f"Error al exportar documento: {str(e)}")

@router.post("/templates")
async def save_template(payload: TemplatePayload = Body(...)):
    """Saves the current coordinate configuration (fields & overlays) as a reusable template."""
    template_id = str(uuid.uuid4())
    template_path = settings.TEMPLATE_DIR / f"{template_id}.json"
    
    template_data = {
        "id": template_id,
        "name": payload.name,
        "pdf_name": payload.pdf_name,
        "fields": [f.model_dump() for f in payload.fields],
        "overlays": [o.model_dump() for o in payload.overlays]
    }
    
    try:
        with open(template_path, "w", encoding="utf-8") as f:
            json.dump(template_data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        logger.error(f"Failed to save template: {e}")
        raise HTTPException(status_code=500, detail="Error interno al guardar la plantilla.")
        
    return {
        "template_id": template_id,
        "status": "created",
        "name": payload.name
    }

@router.get("/templates/{template_id}")
async def get_template(template_id: str):
    """Loads a previously saved template configuration."""
    template_path = settings.TEMPLATE_DIR / f"{template_id}.json"
    if not template_path.exists():
        raise HTTPException(status_code=404, detail="Plantilla no encontrada.")
        
    try:
        with open(template_path, "r", encoding="utf-8") as f:
            template_data = json.load(f)
        return template_data
    except Exception as e:
        logger.error(f"Failed to read template: {e}")
        raise HTTPException(status_code=500, detail="Error al cargar la plantilla.")
