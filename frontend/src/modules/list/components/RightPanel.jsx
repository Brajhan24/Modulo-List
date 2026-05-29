import { Trash2, Type, Layout, Sliders } from 'lucide-react'
import './RightPanel.css'

// Helper: Convert float RGB [r, g, b] (0 to 1) to Hex color string "#rrggbb"
function rgbToHex(rgb) {
  if (!rgb || !Array.isArray(rgb) || rgb.length < 3) return '#000000';
  return '#' + rgb.map(v => {
    const byte = Math.max(0, Math.min(255, Math.round(v * 255)));
    return byte.toString(16).padStart(2, '0');
  }).join('');
}

// Helper: Convert Hex color string "#rrggbb" to float RGB [r, g, b] (0 to 1)
function hexToRgb(hex) {
  const cleanHex = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = parseInt(cleanHex.slice(0, 2), 16) / 255;
  const g = parseInt(cleanHex.slice(2, 4), 16) / 255;
  const b = parseInt(cleanHex.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export default function RightPanel({
  selected,
  isField,
  isOverlay,
  updateField,
  updateOverlay,
  onDelete
}) {
  if (!selected) {
    return (
      <aside className="right-panel">
        <div className="panel-header">
          <div className="title-row">
            <Sliders size={14} className="panel-icon" />
            <span>Propiedades</span>
          </div>
        </div>
        <div className="panel-body empty">
          <div className="empty-inspector">
            <Sliders size={28} className="inspector-decor-icon" />
            <p>Ningún elemento seleccionado</p>
            <span>Haz clic en un campo de texto o cobertura en la página para configurar sus propiedades y posición.</span>
          </div>
        </div>
      </aside>
    );
  }

  // Handle position/size updates
  const handlePropChange = (key, val) => {
    const numVal = parseFloat(val);
    if (isNaN(numVal)) return;

    if (isField) {
      updateField({ [key]: numVal });
    } else if (isOverlay) {
      updateOverlay({ [key]: numVal });
    }
  };

  return (
    <aside className="right-panel animate-fade">
      {/* Header */}
      <div className="panel-header">
        <div className="title-row">
          <Sliders size={14} className="panel-icon" />
          <span>Propiedades</span>
        </div>
        <span className={`badge-type ${isField ? 'field' : 'overlay'}`}>
          {isField ? 'Texto' : 'Máscara'}
        </span>
      </div>

      {/* Inspector Form */}
      <div className="panel-body">
        {/* Posicionamiento */}
        <div className="property-group">
          <h4 className="group-title">Posición (PDF Points)</h4>
          <div className="grid-2x2">
            <div className="input-field-wrapper">
              <label>Eje X</label>
              <input
                type="number"
                value={Math.round(selected.x)}
                onChange={e => handlePropChange('x', e.target.value)}
                min="0"
              />
            </div>
            <div className="input-field-wrapper">
              <label>Eje Y</label>
              <input
                type="number"
                value={Math.round(selected.y)}
                onChange={e => handlePropChange('y', e.target.value)}
                min="0"
              />
            </div>
            <div className="input-field-wrapper">
              <label>Ancho</label>
              <input
                type="number"
                value={Math.round(selected.width)}
                onChange={e => handlePropChange('width', e.target.value)}
                min="10"
              />
            </div>
            <div className="input-field-wrapper">
              <label>Alto</label>
              <input
                type="number"
                value={Math.round(selected.height)}
                onChange={e => handlePropChange('height', e.target.value)}
                min="10"
              />
            </div>
          </div>
        </div>

        {/* Text Field Options */}
        {isField && (
          <>
            {/* Contenido */}
            <div className="property-group">
              <h4 className="group-title">Contenido del Campo</h4>
              <div className="input-field-wrapper col">
                <textarea
                  value={selected.text}
                  onChange={e => updateField({ text: e.target.value })}
                  placeholder="Introduce el texto que se estampará..."
                  rows={4}
                />
              </div>
            </div>

            {/* Tipografía */}
            <div className="property-group">
              <h4 className="group-title">Tipografía</h4>
              <div className="input-field-wrapper">
                <label>Fuente</label>
                <select
                  value={selected.font_family}
                  onChange={e => updateField({ font_family: e.target.value })}
                >
                  <option value="Helvetica">Helvetica (Sans-serif)</option>
                  <option value="Times-Roman">Times New Roman (Serif)</option>
                  <option value="Courier">Courier (Monospace)</option>
                </select>
              </div>

              <div className="input-field-wrapper" style={{ marginTop: '12px' }}>
                <label>Tamaño</label>
                <input
                  type="number"
                  value={selected.font_size}
                  onChange={e => updateField({ font_size: Math.max(6, parseInt(e.target.value) || 12) })}
                  min="6"
                  max="72"
                />
              </div>
            </div>

            {/* Colores */}
            <div className="property-group">
              <h4 className="group-title">Colores y Relleno</h4>
              
              <div className="color-row">
                <label>Color Texto</label>
                <div className="color-picker-wrap">
                  <input
                    type="color"
                    value={rgbToHex(selected.font_color)}
                    onChange={e => updateField({ font_color: hexToRgb(e.target.value) })}
                  />
                  <span className="hex-label">{rgbToHex(selected.font_color).toUpperCase()}</span>
                </div>
              </div>

              <div className="color-row" style={{ marginTop: '12px' }}>
                <label>Fondo</label>
                <div className="toggle-bg-options">
                  <button
                    className={`toggle-bg-opt ${!selected.bg_color ? 'active-opt' : ''}`}
                    onClick={() => updateField({ bg_color: null })}
                  >
                    Transparente
                  </button>
                  <button
                    className={`toggle-bg-opt ${selected.bg_color ? 'active-opt' : ''}`}
                    onClick={() => updateField({ bg_color: [1, 1, 1] })}
                  >
                    Sólido
                  </button>
                </div>
              </div>

              {selected.bg_color && (
                <div className="color-row" style={{ marginTop: '12px', animation: 'fadeIn 0.2s ease' }}>
                  <label>Color Fondo</label>
                  <div className="color-picker-wrap">
                    <input
                      type="color"
                      value={rgbToHex(selected.bg_color)}
                      onChange={e => updateField({ bg_color: hexToRgb(e.target.value) })}
                    />
                    <span className="hex-label">{rgbToHex(selected.bg_color).toUpperCase()}</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Overlay Block Options */}
        {isOverlay && (
          <div className="property-group">
            <h4 className="group-title">Opciones de Máscara</h4>
            <div className="color-row">
              <label>Color Relleno</label>
              <div className="color-picker-wrap">
                <input
                  type="color"
                  value={rgbToHex(overlayColorSelector(selected))}
                  onChange={e => updateOverlay({ color: hexToRgb(e.target.value) })}
                />
                <span className="hex-label">{rgbToHex(overlayColorSelector(selected)).toUpperCase()}</span>
              </div>
            </div>
            <div className="quick-colors" style={{ marginTop: '12px' }}>
              <button
                className="quick-color-btn white"
                onClick={() => updateOverlay({ color: [1, 1, 1] })}
                title="Blanco"
              />
              <button
                className="quick-color-btn black"
                onClick={() => updateOverlay({ color: [0, 0, 0] })}
                title="Negro"
              />
              <button
                className="quick-color-btn gray"
                onClick={() => updateOverlay({ color: [0.5, 0.5, 0.5] })}
                title="Gris"
              />
            </div>
          </div>
        )}

        {/* Delete button */}
        <div className="panel-actions">
          <button className="delete-element-btn" onClick={onDelete}>
            <Trash2 size={14} />
            <span>Eliminar Elemento</span>
          </button>
        </div>
      </div>
    </aside>
  );
}

// Fallback selector for overlay color structure
function overlayColorSelector(selected) {
  return selected.color || [1, 1, 1];
}
