import os
from pathlib import Path

class Settings:
    # Project Base Path
    BASE_DIR: Path = Path(__file__).resolve().parent.parent.parent
    
    # Upload and Output Storage
    UPLOAD_DIR: Path = BASE_DIR / "uploads"
    OUTPUT_DIR: Path = BASE_DIR / "outputs"
    TEMPLATE_DIR: Path = BASE_DIR / "templates"
    
    # Ensure directories exist
    def __init__(self):
        self.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        self.OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        self.TEMPLATE_DIR.mkdir(parents=True, exist_ok=True)

    # File Upload limits
    MAX_FILE_SIZE: int = 25 * 1024 * 1024  # 25 MB
    ALLOWED_EXTENSIONS: set = {".pdf", ".docx", ".xlsx"}
    
    # CORS Configurations
    CORS_ORIGINS: list = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4000",
        "http://127.0.0.1:4000",
        "http://localhost",
        "http://127.0.0.1"
    ]
    
    # Temporary storage retention (in seconds) - 30 minutes
    TEMP_FILE_RETENTION: int = 30 * 60

settings = Settings()
