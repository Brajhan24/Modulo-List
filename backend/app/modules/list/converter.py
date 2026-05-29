import os
import subprocess
import platform
import logging
from pathlib import Path
from fastapi import HTTPException

logger = logging.getLogger("document_converter")

def get_libreoffice_command() -> str:
    """Detects the LibreOffice executable path based on OS."""
    if platform.system() == "Windows":
        possible_paths = [
            Path(r"C:\Program Files\LibreOffice\program\soffice.exe"),
            Path(r"C:\Program Files (x86)\LibreOffice\program\soffice.exe"),
            Path(os.environ.get("PROGRAMFILES", r"C:\Program Files")) / "LibreOffice" / "program" / "soffice.exe",
            Path(os.environ.get("PROGRAMFILES(X86)", r"C:\Program Files (x86)")) / "LibreOffice" / "program" / "soffice.exe"
        ]
        for path in possible_paths:
            if path.exists():
                return str(path)
        # Fallback to path
        return "soffice"
    else:
        # Linux/Docker fallback
        return "libreoffice"

def convert_with_ms_office(input_path: Path, output_path: Path) -> bool:
    """
    Attempts to convert via Microsoft Office COM (Windows only) for 100% layout fidelity.
    Returns True if successful, False if it should fallback.
    """
    if platform.system() != "Windows":
        return False
        
    try:
        suffix = input_path.suffix.lower()
        if suffix == ".docx":
            from docx2pdf import convert
            # docx2pdf handles Word COM automation
            convert(str(input_path.resolve()), str(output_path.resolve()))
            return True
            
        elif suffix == ".xlsx":
            import win32com.client
            # 0 is the xlTypePDF constant in Excel COM
            excel = win32com.client.DispatchEx("Excel.Application")
            excel.Visible = False
            try:
                wb = excel.Workbooks.Open(str(input_path.resolve()))
                wb.ExportAsFixedFormat(0, str(output_path.resolve()))
                wb.Close(False)
            finally:
                excel.Quit()
            return True
            
    except Exception as e:
        logger.warning(f"Native MS Office conversion failed, falling back to LibreOffice. Reason: {e}")
        return False
        
    return False

def convert_to_pdf(input_path: Path) -> Path:
    """
    Converts a DOCX or XLSX file into a PDF.
    If the file is already a PDF, returns the path directly.
    """
    suffix = input_path.suffix.lower()
    if suffix == ".pdf":
        return input_path
        
    if suffix not in {".docx", ".xlsx"}:
        raise ValueError(f"Extension not supported for conversion: {suffix}")
        
    output_path = input_path.with_suffix(".pdf")
    
    # 1. Try Native Microsoft Office (High Fidelity)
    if convert_with_ms_office(input_path, output_path):
        if output_path.exists():
            logger.info(f"Successfully converted to PDF using MS Office Native: {output_path}")
            return output_path
            
    # 2. Fallback to LibreOffice (Headless)
    libreoffice_cmd = get_libreoffice_command()
    
    # Arguments for headless conversion
    cmd = [
        libreoffice_cmd,
        "--headless",
        "--convert-to", "pdf",
        "--outdir", str(input_path.parent),
        str(input_path)
    ]
    
    logger.info(f"Converting file: {input_path} to PDF using command: {' '.join(cmd)}")
    
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=60  # Prevent hanging
        )

        
        if result.returncode != 0:
            logger.error(f"LibreOffice conversion failed. Return code: {result.returncode}. Error: {result.stderr}")
            raise RuntimeError(f"LibreOffice error: {result.stderr or result.stdout}")
            
    except subprocess.TimeoutExpired:
        logger.error(f"LibreOffice conversion timed out for file: {input_path}")
        raise HTTPException(
            status_code=504,
            detail="La conversión del documento tardó demasiado y expiró. Intente con un archivo más ligero."
        )
    except FileNotFoundError:
        logger.error("LibreOffice executable not found. Headless conversion is unavailable.")
        raise HTTPException(
            status_code=500,
            detail="LibreOffice no está instalado o no se encuentra en el Path de ejecución."
        )
    except Exception as e:
        logger.error(f"Unexpected error during document conversion: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Error inesperado al convertir archivo: {str(e)}"
        )
        
    if not output_path.exists():
        logger.error(f"Conversion output file was not created: {output_path}")
        raise HTTPException(
            status_code=500,
            detail="La conversión finalizó pero el archivo PDF de salida no fue generado."
        )
        
    logger.info(f"Successfully converted to PDF: {output_path}")
    return output_path
