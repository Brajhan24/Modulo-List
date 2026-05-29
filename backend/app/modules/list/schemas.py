from pydantic import BaseModel, Field
from typing import List, Optional

class FieldSchema(BaseModel):
    page: int = Field(..., description="Index of the page (0-indexed)")
    x: float = Field(..., description="X coordinate in PDF points")
    y: float = Field(..., description="Y coordinate in PDF points")
    width: float = Field(..., description="Width in PDF points")
    height: float = Field(..., description="Height in PDF points")
    text: str = Field("", description="Text content to draw")
    font_family: str = Field("Helvetica", description="PDF font name (Helvetica, Times-Roman, Courier)")
    font_size: int = Field(12, description="Font size in points")
    font_color: List[float] = Field([0.0, 0.0, 0.0], description="RGB values from 0.0 to 1.0")
    bg_color: Optional[List[float]] = Field(None, description="Optional RGB background fill values from 0.0 to 1.0")

class OverlaySchema(BaseModel):
    page: int = Field(..., description="Index of the page (0-indexed)")
    x: float = Field(..., description="X coordinate in PDF points")
    y: float = Field(..., description="Y coordinate in PDF points")
    width: float = Field(..., description="Width in PDF points")
    height: float = Field(..., description="Height in PDF points")
    color: List[float] = Field([1.0, 1.0, 1.0], description="RGB values from 0.0 to 1.0")

class ExportPayload(BaseModel):
    pdf_name: str = Field(..., description="Filename of the base PDF to edit")
    fields: List[FieldSchema] = Field(default=[], description="List of text fields to draw")
    overlays: List[OverlaySchema] = Field(default=[], description="List of overlays to draw")

class TemplatePayload(BaseModel):
    name: str = Field(..., description="User-friendly name of the template")
    pdf_name: str = Field(..., description="Filename of the associated base PDF")
    fields: List[FieldSchema] = Field(default=[])
    overlays: List[OverlaySchema] = Field(default=[])
