import uuid
import logging
from pathlib import Path
from typing import List
import fitz  # PyMuPDF
from app.core.config import settings
from app.modules.list.schemas import FieldSchema, OverlaySchema

logger = logging.getLogger("pdf_editor")

# Map user-friendly font names to standard PDF built-in fonts in PyMuPDF
FONT_MAP = {
    "Helvetica": "helv",
    "Times-Roman": "times",
    "Courier": "cour",
}

def apply_overlays_and_fields(
    source_pdf_name: str,
    fields: List[FieldSchema],
    overlays: List[OverlaySchema]
) -> Path:
    """
    Applies white/black overlays and text fields to a PDF template
    using native PDF coordinates (points) and outputs the modified PDF.
    """
    source_path = settings.UPLOAD_DIR / source_pdf_name
    if not source_path.exists():
        raise FileNotFoundError(f"Base PDF not found: {source_pdf_name}")
        
    logger.info(f"Opening base PDF for editing: {source_path}")
    doc = fitz.open(str(source_path))
    
    # 1. Apply Overlays (Masking shapes/rectangles to cover text)
    for index, ov in enumerate(overlays):
        try:
            if ov.page < 0 or ov.page >= len(doc):
                logger.warning(f"Overlay {index} has invalid page {ov.page}. Skipping.")
                continue
                
            page = doc[ov.page]
            page_rect = page.rect  # (0, 0, width, height) in PDF points

            # Clamp overlay to page bounds so it is always visible
            x0 = max(0.0, ov.x)
            y0 = max(0.0, ov.y)
            x1 = min(page_rect.width, ov.x + ov.width)
            y1 = min(page_rect.height, ov.y + ov.height)

            if x1 <= x0 or y1 <= y0:
                logger.warning(
                    f"Overlay {index} on page {ov.page} is entirely outside the page bounds "
                    f"(raw rect=({ov.x},{ov.y},{ov.x+ov.width},{ov.y+ov.height}), "
                    f"page size={page_rect.width}x{page_rect.height}). Skipping."
                )
                continue

            rect = fitz.Rect(x0, y0, x1, y1)
            color = tuple(ov.color)
            
            logger.info(f"Applying overlay {index} on page {ov.page}: rect={rect}, color={color}")
            page.draw_rect(rect, color=color, fill=color, width=0)
        except Exception as e:
            logger.error(f"Error drawing overlay {index} on page {ov.page}: {e}")
            
    # 2. Apply Text Fields
    for index, f in enumerate(fields):
        try:
            if f.page < 0 or f.page >= len(doc):
                logger.warning(f"Field {index} has invalid page {f.page}. Skipping.")
                continue
                
            page = doc[f.page]
            page_rect = page.rect  # (0, 0, width, height) in PDF points

            # Clamp field rect to page bounds
            x0 = max(0.0, f.x)
            y0 = max(0.0, f.y)
            x1 = min(page_rect.width, f.x + f.width)
            y1 = min(page_rect.height, f.y + f.height)

            if x1 <= x0 or y1 <= y0:
                logger.warning(
                    f"Field {index} on page {f.page} is entirely outside the page bounds "
                    f"(raw rect=({f.x},{f.y},{f.x+f.width},{f.y+f.height}), "
                    f"page size={page_rect.width}x{page_rect.height}). Skipping."
                )
                continue

            rect = fitz.Rect(x0, y0, x1, y1)
            
            # Map font family to PDF standard font code
            font_code = FONT_MAP.get(f.font_family, "helv")
            font_color = tuple(f.font_color)
            
            # 2.1. Draw background color if configured
            if f.bg_color is not None:
                bg_color = tuple(f.bg_color)
                page.draw_rect(rect, color=bg_color, fill=bg_color, width=0)
                
            # 2.2. Stamp text using insert_textbox for precise boundaries, automatic wrapping,
            # and exact alignment with the frontend container.
            # We offset the x-coordinate by +3.0 points to perfectly compensate for the HTML 
            # <textarea> native text rendering inset on the left.
            offset_rect = fitz.Rect(x0 + 3.0, y0, x1 + 3.0, y1)
            
            logger.info(
                f"Inserting text field {index} on page {f.page}: "
                f"rect={offset_rect}, font={font_code}, size={f.font_size}, text={repr(f.text)}"
            )

            page.insert_textbox(
                offset_rect,
                f.text,
                fontsize=f.font_size,
                fontname=font_code,
                color=font_color,
                align=0,  # Left-aligned
            )

        except Exception as e:
            logger.error(f"Error stamping field {index} on page {f.page}: {e}")
            
    # Save output to outputs folder with unique ID
    out_name = f"export_{uuid.uuid4().hex}.pdf"
    out_path = settings.OUTPUT_DIR / out_name
    
    logger.info(f"Saving edited PDF to: {out_path}")
    doc.save(str(out_path), garbage=4, deflate=True)
    doc.close()
    
    return out_path
