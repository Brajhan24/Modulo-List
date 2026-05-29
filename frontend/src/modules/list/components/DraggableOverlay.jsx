import { useRef, useState } from 'react'
import { GripHorizontal, Trash2 } from 'lucide-react'
import { rgbToHex, hexToRgb } from '../utils/coords.js'
import './DraggableElement.css'

export default function DraggableOverlay({
  overlay,
  bounds,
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

  const formatRGB = (rgb) => {
    if (!rgb) return 'rgb(255, 255, 255)';
    const [r, g, b] = rgb;
    return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
  };

  const handleMouseDown = (e, forceDrag = false) => {
    if (e.target.classList.contains('resize-handle')) return;
    
    e.stopPropagation();
    onSelect();
    setDragging(true);
    
    dragStart.current = {
      mx: e.clientX,
      my: e.clientY,
      pdfX: overlay.x,
      pdfY: overlay.y
    };

    const handleMouseMove = (ev) => {
      if (!dragStart.current) return;
      
      const dxScreen = ev.clientX - dragStart.current.mx;
      const dyScreen = ev.clientY - dragStart.current.my;
      
      const dxPoints = (dxScreen / zoom) * pageScale.scaleX;
      const dyPoints = (dyScreen / zoom) * pageScale.scaleY;

      onUpdate({
        x: Math.max(0, dragStart.current.pdfX + dxPoints),
        y: Math.max(0, dragStart.current.pdfY + dyPoints)
      }, false); // intermediate steps: do not commit history
    };

    const handleMouseUp = () => {
      setDragging(false);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      
      // Save position to history
      onUpdate({}, true);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const handleResizeMouseDown = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setResizing(true);
    
    const startW = overlay.width;
    const startH = overlay.height;
    const startX = e.clientX;
    const startY = e.clientY;

    const handleResizeMouseMove = (ev) => {
      const dxScreen = ev.clientX - startX;
      const dyScreen = ev.clientY - startY;
      
      const dxPoints = (dxScreen / zoom) * pageScale.scaleX;
      const dyPoints = (dyScreen / zoom) * pageScale.scaleY;

      onUpdate({
        width: Math.max(20, startW + dxPoints),
        height: Math.max(16, startH + dyPoints)
      }, false);
    };

    const handleResizeMouseUp = () => {
      setResizing(false);
      window.removeEventListener('mousemove', handleResizeMouseMove);
      window.removeEventListener('mouseup', handleResizeMouseUp);
      
      // Save size to history
      onUpdate({}, true);
    };

    window.addEventListener('mousemove', handleResizeMouseMove);
    window.addEventListener('mouseup', handleResizeMouseUp);
  };

  const renderToolbarBelow = bounds.top < 50;

  return (
    <div
      className={`draggable-element overlay-element ${selected ? 'selected' : ''} ${dragging ? 'dragging' : ''}`}
      style={{
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
        backgroundColor: formatRGB(overlay.color)
      }}
      onMouseDown={handleMouseDown}
    >
      {selected && (
        <>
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
            
            <div className="toolbar-color-picker" title="Color de máscara personalizado">
              <input 
                type="color" 
                value={rgbToHex(overlay.color)}
                onChange={(e) => onUpdate({ color: hexToRgb(e.target.value) }, true)}
              />
              <div className="color-indicator" style={{ backgroundColor: formatRGB(overlay.color) }} />
            </div>

            <div className="preset-colors-row">
              <div 
                className="preset-color-dot" 
                style={{ backgroundColor: '#ffffff' }} 
                onClick={() => onUpdate({ color: [1, 1, 1] }, true)}
                title="Blanco"
              />
              <div 
                className="preset-color-dot" 
                style={{ backgroundColor: '#000000' }} 
                onClick={() => onUpdate({ color: [0, 0, 0] }, true)}
                title="Negro"
              />
              <div 
                className="preset-color-dot" 
                style={{ backgroundColor: '#808080' }} 
                onClick={() => onUpdate({ color: [0.5, 0.5, 0.5] }, true)}
                title="Gris"
              />
            </div>
            
            <div className="toolbar-divider" />
            
            <button className="toolbar-btn delete" onClick={onDelete} title="Eliminar elemento">
              <Trash2 size={12} />
            </button>
          </div>

          <span className="overlay-label">Cobertura</span>
          <div className="resize-handle" onMouseDown={handleResizeMouseDown} />
        </>
      )}
    </div>
  )
}
