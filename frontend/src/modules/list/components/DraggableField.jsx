import { useRef, useState } from 'react'
import { GripHorizontal, Plus, Minus, Type, Trash2 } from 'lucide-react'
import { rgbToHex, hexToRgb } from '../utils/coords.js'
import './DraggableElement.css'

export default function DraggableField({
  field,
  left,
  top,
  width,
  height,
  selected,
  onSelect,
  onUpdate,
  pageScale,
  zoom = 1.0,
  onDelete
}) {
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const dragStart = useRef(null);

  // Convert float RGB values to CSS string: [0, 0, 0] -> rgb(0,0,0)
  const formatRGB = (rgb) => {
    if (!rgb) return 'transparent';
    const [r, g, b] = rgb;
    return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
  };

  const handleMouseDown = (e, forceDrag = false) => {
    if (e.target.classList.contains('resize-handle')) return;
    if (!forceDrag && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return; // Permit text editing/cursor inside input
    
    e.stopPropagation();
    onSelect();
    setDragging(true);
    
    // Cache startup state in PDF points and screen coordinate
    dragStart.current = {
      mx: e.clientX,
      my: e.clientY,
      pdfX: field.x,
      pdfY: field.y
    };

    const handleMouseMove = (ev) => {
      if (!dragStart.current) return;
      
      const dxScreen = ev.clientX - dragStart.current.mx;
      const dyScreen = ev.clientY - dragStart.current.my;
      
      // Remove zoom scaling from screen delta
      const dxUnzoomed = dxScreen / zoom;
      const dyUnzoomed = dyScreen / zoom;
      
      // Translate to PDF points using scaling factor
      const dxPoints = dxUnzoomed * pageScale.scaleX;
      const dyPoints = dyUnzoomed * pageScale.scaleY;

      onUpdate({
        x: Math.max(0, dragStart.current.pdfX + dxPoints),
        y: Math.max(0, dragStart.current.pdfY + dyPoints)
      }, false); // false = do not push intermediate steps to Undo stack
    };

    const handleMouseUp = () => {
      setDragging(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      
      // Commit final position to history once mouse is released
      onUpdate({}, true);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleResizeMouseDown = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setResizing(true);
    
    const startW = field.width;
    const startH = field.height;
    const startX = e.clientX;
    const startY = e.clientY;

    const handleResizeMouseMove = (ev) => {
      const dxScreen = ev.clientX - startX;
      const dyScreen = ev.clientY - startY;
      
      // Translate screen delta to PDF points
      const dxPoints = (dxScreen / zoom) * pageScale.scaleX;
      const dyPoints = (dyScreen / zoom) * pageScale.scaleY;

      onUpdate({
        width: Math.max(30, startW + dxPoints),
        height: Math.max(16, startH + dyPoints)
      }, false);
    };

    const handleResizeMouseUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', handleResizeMouseMove);
      window.removeEventListener('mouseup', handleResizeMouseUp);
      
      // Save sizing state
      onUpdate({}, true);
    };

    window.addEventListener('mousemove', handleResizeMouseMove);
    window.addEventListener('mouseup', handleResizeMouseUp);
  };

  const renderToolbarBelow = top < 50;

  return (
    <div
      className={`draggable-element field-element ${selected ? 'selected' : ''} ${dragging ? 'dragging' : ''}`}
      style={{
        left: left,
        top: top,
        width: width,
        height: height,
        backgroundColor: formatRGB(field.bg_color)
      }}
      onMouseDown={handleMouseDown}
    >
      {selected && (
        <div 
          className={`element-toolbar glass animate-fade ${renderToolbarBelow ? 'below' : ''}`}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <div 
            className="drag-handle" 
            title="Arrastrar"
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleMouseDown(e, true);
            }}
          >
            <GripHorizontal size={14} />
          </div>
          <div className="toolbar-divider" />
          
          <button 
            className="toolbar-btn" 
            onClick={() => onUpdate({ font_size: Math.max(6, field.font_size - 1) }, true)}
            title="Reducir fuente"
          >
            <Minus size={12} />
          </button>
          <span className="toolbar-val">{field.font_size}</span>
          <button 
            className="toolbar-btn" 
            onClick={() => onUpdate({ font_size: Math.min(72, field.font_size + 1) }, true)}
            title="Aumentar fuente"
          >
            <Plus size={12} />
          </button>
          
          <div className="toolbar-divider" />
          
          <div className="toolbar-color-picker" title="Color de letra">
            <input 
              type="color" 
              value={rgbToHex(field.font_color)}
              onChange={(e) => onUpdate({ font_color: hexToRgb(e.target.value) }, true)}
            />
            <Type size={12} style={{ color: formatRGB(field.font_color) }} />
          </div>
          
          <button 
            className={`toolbar-btn ${field.bg_color ? 'active' : ''}`}
            onClick={() => onUpdate({ bg_color: field.bg_color ? null : [1, 1, 1] }, true)}
            title="Color de fondo (Sólido / Transparente)"
          >
            <div className="bg-toggle-icon" style={{ backgroundColor: field.bg_color ? formatRGB(field.bg_color) : 'transparent', border: '1px solid currentColor' }} />
          </button>
          
          {field.bg_color && (
            <div className="toolbar-color-picker" title="Color de fondo">
              <input 
                type="color" 
                value={rgbToHex(field.bg_color)}
                onChange={(e) => onUpdate({ bg_color: hexToRgb(e.target.value) }, true)}
              />
              <div className="color-indicator" style={{ backgroundColor: formatRGB(field.bg_color) }} />
            </div>
          )}
          
          <div className="toolbar-divider" />
          
          <button className="toolbar-btn delete" onClick={onDelete} title="Eliminar elemento">
            <Trash2 size={12} />
          </button>
        </div>
      )}

      <textarea
        className="field-input"
        style={{
          fontSize: `${field.font_size}px`,
          color: formatRGB(field.font_color),
          fontFamily: field.font_family === 'Courier' ? 'var(--font-mono)' : 'var(--font-ui)'
        }}
        value={field.text}
        placeholder="Escribe aquí..."
        onChange={(e) => onUpdate({ text: e.target.value }, true)}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      />
      
      {selected && (
        <div className="resize-handle" onMouseDown={handleResizeMouseDown} />
      )}
    </div>
  )
}
