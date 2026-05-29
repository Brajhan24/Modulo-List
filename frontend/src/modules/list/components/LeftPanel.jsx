import { Layers, FileText, Square } from 'lucide-react'
import './LeftPanel.css'

export default function LeftPanel({ fields, overlays, selected, setSelected, currentPage }) {
  // Filter elements to display only those belonging to the current page (0-indexed on state, 1-indexed on UI)
  const pageFields = fields.filter(f => f.page === currentPage - 1);
  const pageOverlays = overlays.filter(o => o.page === currentPage - 1);

  const items = [
    ...pageFields.map(f => ({ ...f, kind: 'field' })),
    ...pageOverlays.map(o => ({ ...o, kind: 'overlay' }))
  ];

  return (
    <aside className="left-panel">
      {/* Header */}
      <div className="panel-header">
        <div className="title-row">
          <Layers size={14} className="panel-icon" />
          <span>Capas de Página</span>
        </div>
        <span className="count-badge">{items.length}</span>
      </div>

      {/* Layers List */}
      <div className="panel-body">
        {items.length === 0 ? (
          <div className="panel-empty-state">
            <p className="primary-text">Sin elementos aún</p>
            <p className="secondary-text">Usa las herramientas de arriba para insertar campos de texto o coberturas sobre esta página.</p>
          </div>
        ) : (
          <ul className="layers-list">
            {items.map(item => {
              const isSelected = selected === item.id;
              const isField = item.kind === 'field';
              
              return (
                <li
                  key={item.id}
                  className={`layer-item ${isSelected ? 'layer-selected' : ''}`}
                  onClick={() => setSelected(item.id)}
                >
                  <div className="layer-left">
                    <span className={`layer-badge ${item.kind}`}>
                      {isField ? <FileText size={10} /> : <Square size={10} />}
                    </span>
                    <span className="layer-label" title={isField ? (item.text || 'Campo de texto') : 'Cobertura'}>
                      {isField ? (item.text.trim() || <span className="empty-text">Texto vacío...</span>) : 'Cobertura / Máscara'}
                    </span>
                  </div>
                  
                  <span className="layer-coords">
                    {Math.round(item.x)},{Math.round(item.y)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Footer statistics */}
      <div className="panel-footer">
        <div className="stat-item">
          <span className="label">Campos de Texto</span>
          <span className="value">{fields.length}</span>
        </div>
        <div className="stat-item">
          <span className="label">Coberturas</span>
          <span className="value">{overlays.length}</span>
        </div>
      </div>
    </aside>
  );
}
