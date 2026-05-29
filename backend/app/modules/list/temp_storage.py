import time
import logging
from pathlib import Path
from app.core.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("temp_storage")

def clean_temp_storage() -> int:
    """
    Scans upload and output folders to delete files older than
    the retention period specified in settings (default 24h).
    Returns the count of deleted files.
    """
    now = time.time()
    deleted_count = 0
    
    target_dirs = [settings.UPLOAD_DIR, settings.OUTPUT_DIR]
    
    for directory in target_dirs:
        if not directory.exists():
            continue
            
        for file_path in directory.iterdir():
            if file_path.is_file():
                # Get last modification time
                mtime = file_path.stat().st_mtime
                age_seconds = now - mtime
                
                if age_seconds > settings.TEMP_FILE_RETENTION:
                    try:
                        file_path.unlink()
                        deleted_count += 1
                        logger.info(f"Successfully deleted expired file: {file_path.name} ({age_seconds/3600:.1f} hours old)")
                    except Exception as e:
                        logger.error(f"Failed to delete expired file {file_path.name}: {e}")
                        
    return deleted_count
