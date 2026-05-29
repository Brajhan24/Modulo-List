import { useState } from 'react'
import {
  MousePointer,
  Type,
  Square,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Undo2,
  Redo2,
  Save,
  FolderOpen,
  Download,
  Plus
} from 'lucide-react'
import './Toolbar.css'

export default function Toolbar({
  docName,
  activeTool,
  setActiveTool,
  zoom,
  setZoom,
  currentPage,
  numPages,
  setCurrentPage,
  onExport,
  exporting,
  onSaveTemplate,
  onLoadTemplate,
  savingTemplate,
  onNew,
  canUndo,
  canRedo,
  onUndo,
  onRedo
}) {
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateAction, setTemplateAction] = useState('save'); // 'save' | 'load'
  const [templateName, setTemplateName] = useState('');
  const [templateId, setTemplateId] = useState('');

  const openTemplateDialog = (action) => {
    setTemplateAction(action);
    setTemplateName('');
    setTemplateId('');
    setShowTemplateModal(true);
  };

  const submitTemplateAction = () => {
    if (templateAction === 'save') {
      onSaveTemplate(templateName);
    } else {
      onLoadTemplate(templateId);
    }
    setShowTemplateModal(false);
  };

  return (
    <header className="toolbar glass">
      {/* Left section: Branding and Document info */}
      <div className="toolbar-section left">
        <button className="logo-badge" onClick={onNew} title="Volver a subir archivo">
          LIST
        </button>
        <span className="divider" />
        <span className="doc-title" title={docName}>{docName}</span>
      </div>

      {/* Center section: Editing Tools */}
      <div className="toolbar-section center">
        <button
          className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`}
          onClick={() => setActiveTool('select')}
          title="Seleccionar y mover elementos (V)"
        >
          <MousePointer className="tool-icon" />
          <span>Seleccionar</span>
        </button>
        
        <button
          className={`tool-btn ${activeTool === 'text' ? 'active' : ''}`}
          onClick={() => setActiveTool('text')}
          title="Insertar campo de texto interactivo (T)"
        >
          <Type className="tool-icon" />
          <span>Texto</span>
        </button>
        
        <button
          className={`tool-btn ${activeTool === 'overlay' ? 'active' : ''}`}
          onClick={() => setActiveTool('overlay')}
          title="Insertar cobertura de ocultación (O)"
        >
          <Square className="tool-icon" />
          <span>Cobertura</span>
        </button>
      </div>

      {/* Right section: Navigation, Zoom, Template & Export actions */}
      <div className="toolbar-section right">
        {/* Undo/Redo */}
        <div className="btn-group">
          <button
            className="action-btn-sm"
            onClick={onUndo}
            disabled={!canUndo}
            title="Deshacer (Ctrl+Z)"
          >
            <Undo2 className="tool-icon" />
          </button>
          <button
            className="action-btn-sm"
            onClick={onRedo}
            disabled={!canRedo}
            title="Rehacer (Ctrl+Y)"
          >
            <Redo2 className="tool-icon" />
          </button>
        </div>

        <span className="divider-sm" />

        {/* Page Nav */}
        {numPages > 0 && (
          <div className="page-navigator">
            <button
              className="nav-arrow"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="page-display">
              <span className="current">{currentPage}</span>
              <span className="separator">/</span>
              <span className="total">{numPages}</span>
            </span>
            <button
              className="nav-arrow"
              onClick={() => setCurrentPage(p => Math.min(numPages, p + 1))}
              disabled={currentPage >= numPages}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        <span className="divider-sm" />

        {/* Zoom */}
        <div className="zoom-widget">
          <button
            className="zoom-action"
            onClick={() => setZoom(z => Math.max(0.5, +(z - 0.1).toFixed(1)))}
            disabled={zoom <= 0.5}
          >
            <ZoomOut size={14} />
          </button>
          <span className="zoom-text">{Math.round(zoom * 100)}%</span>
          <button
            className="zoom-action"
            onClick={() => setZoom(z => Math.min(2.0, +(z + 0.1).toFixed(1)))}
            disabled={zoom >= 2.0}
          >
            <ZoomIn size={14} />
          </button>
        </div>

        <span className="divider-sm" />

        {/* Templates */}
        <div className="btn-group">
          <button
            className="action-btn"
            onClick={() => openTemplateDialog('save')}
            title="Guardar como plantilla reutilizable"
          >
            <Save size={16} />
            <span>Plantilla</span>
          </button>
          <button
            className="action-btn"
            onClick={() => openTemplateDialog('load')}
            title="Cargar plantilla guardada"
          >
            <FolderOpen size={16} />
          </button>
        </div>

        <span className="divider" />

        {/* Export Button */}
        <button
          className={`export-btn-primary ${exporting ? 'loading-state' : ''}`}
          onClick={onExport}
          disabled={exporting}
        >
          {exporting ? (
            <>
              <div className="spinner" />
              <span>Exportando...</span>
            </>
          ) : (
            <>
              <Download size={16} />
              <span>Exportar PDF</span>
            </>
          )}
        </button>
      </div>

      {/* Modal for Save/Load Template */}
      {showTemplateModal && (
        <div className="template-modal-backdrop">
          <div className="template-modal-content glass">
            <h2>{templateAction === 'save' ? 'Guardar Plantilla' : 'Cargar Plantilla'}</h2>
            <p>
              {templateAction === 'save'
                ? 'Asigna un nombre para identificar la distribución de los campos en el documento.'
                : 'Pega el identificador único (UUID) de la plantilla a importar.'}
            </p>
            
            {templateAction === 'save' ? (
              <input
                type="text"
                placeholder="Ej. Formulario de Admisión A4"
                value={templateName}
                onChange={e => setTemplateName(e.target.value)}
                autoFocus
              />
            ) : (
              <input
                type="text"
                placeholder="Ej. a8f5b3c4-d102-4ef8-82ef-5fcf309b1fde"
                value={templateId}
                onChange={e => setTemplateId(e.target.value)}
                autoFocus
              />
            )}

            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setShowTemplateModal(false)}>
                Cancelar
              </button>
              <button
                className="btn-confirm"
                onClick={submitTemplateAction}
                disabled={templateAction === 'save' ? !templateName.trim() : !templateId.trim()}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
