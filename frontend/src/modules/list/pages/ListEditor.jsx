import { useState, useCallback, useEffect } from 'react'
import Toolbar from '../components/Toolbar.jsx'
import LeftPanel from '../components/LeftPanel.jsx'
import EditorCanvas from '../components/EditorCanvas.jsx'
import RightPanel from '../components/RightPanel.jsx'
import UploadScreen from '../components/UploadScreen.jsx'
import '../../../App.css'

export default function ListEditor() {
  const [doc, setDoc] = useState(null)          // { file_id, pdf_url, pdf_name, original_name }
  const [fields, setFields] = useState([])      // text fields (stored in PDF points)
  const [overlays, setOverlays] = useState([])  // block overlays (stored in PDF points)
  const [selected, setSelected] = useState(null) // ID of the currently selected element
  const [activeTool, setActiveTool] = useState('select') // select | text | overlay
  
  // Viewport and render controls
  const [numPages, setNumPages] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [zoom, setZoom] = useState(1.0)
  
  // Page scaling info fetched when each page loads: { scaleX, scaleY }
  const [pageScale, setPageScale] = useState({ scaleX: 1, scaleY: 1 })

  // Operation indicators
  const [exporting, setExporting] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [exportError, setExportError] = useState(null)
  
  // Undo/Redo History Stack
  const [history, setHistory] = useState([])
  const [historyIndex, setHistoryIndex] = useState(-1)

  // Push current editor state to history stack
  const saveStateToHistory = useCallback((currentFields, currentOverlays) => {
    const nextHistory = history.slice(0, historyIndex + 1);
    const newState = {
      fields: JSON.parse(JSON.stringify(currentFields)),
      overlays: JSON.parse(JSON.stringify(currentOverlays)),
    };
    
    setHistory([...nextHistory, newState]);
    setHistoryIndex(nextHistory.length);
  }, [history, historyIndex]);

  // Handle Undo operation
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      const prevState = history[prevIndex];
      setFields(prevState.fields);
      setOverlays(prevState.overlays);
      setHistoryIndex(prevIndex);
      setSelected(null);
    }
  }, [history, historyIndex]);

  // Handle Redo operation
  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      const nextState = history[nextIndex];
      setFields(nextState.fields);
      setOverlays(nextState.overlays);
      setHistoryIndex(nextIndex);
      setSelected(null);
    }
  }, [history, historyIndex]);

  // Initialize document upload data
  const handleUpload = useCallback((docInfo) => {
    setDoc(docInfo);
    setFields([]);
    setOverlays([]);
    setSelected(null);
    setCurrentPage(1);
    
    // Clear and init history
    const initialHistory = { fields: [], overlays: [] };
    setHistory([initialHistory]);
    setHistoryIndex(0);
  }, []);

  // Add a text field (in PDF points)
  const addField = useCallback((pageIndex, pdfX, pdfY) => {
    const id = `field_${Date.now()}`;
    const newField = {
      id,
      page: pageIndex,
      x: pdfX,
      y: pdfY,
      width: 150,  // standard dimensions in PDF points
      height: 24,
      text: '',
      font_family: 'Helvetica',
      font_size: 12,
      font_color: [0, 0, 0], // RGB 0-1
      bg_color: null,        // transparent by default
    };
    
    const updatedFields = [...fields, newField];
    setFields(updatedFields);
    setSelected(id);
    setActiveTool('select');
    saveStateToHistory(updatedFields, overlays);
  }, [fields, overlays, saveStateToHistory]);

  // Add an overlay block (in PDF points)
  const addOverlay = useCallback((pageIndex, pdfX, pdfY) => {
    const id = `overlay_${Date.now()}`;
    const newOverlay = {
      id,
      page: pageIndex,
      x: pdfX,
      y: pdfY,
      width: 120,
      height: 30,
      color: [1, 1, 1], // White color
    };
    
    const updatedOverlays = [...overlays, newOverlay];
    setOverlays(updatedOverlays);
    setSelected(id);
    setActiveTool('select');
    saveStateToHistory(fields, updatedOverlays);
  }, [fields, overlays, saveStateToHistory]);

  // Update field parameters and commit to history
  const updateField = useCallback((id, updates, commitHistory = true) => {
    setFields(prev => {
      const nextFields = prev.map(f => f.id === id ? { ...f, ...updates } : f);
      if (commitHistory) {
        saveStateToHistory(nextFields, overlays);
      }
      return nextFields;
    });
  }, [overlays, saveStateToHistory]);

  // Update overlay parameters and commit to history
  const updateOverlay = useCallback((id, updates, commitHistory = true) => {
    setOverlays(prev => {
      const nextOverlays = prev.map(o => o.id === id ? { ...o, ...updates } : o);
      if (commitHistory) {
        saveStateToHistory(fields, nextOverlays);
      }
      return nextOverlays;
    });
  }, [fields, saveStateToHistory]);

  // Delete selected item
  const deleteSelected = useCallback(() => {
    if (!selected) return;
    const nextFields = fields.filter(f => f.id !== selected);
    const nextOverlays = overlays.filter(o => o.id !== selected);
    setFields(nextFields);
    setOverlays(nextOverlays);
    setSelected(null);
    saveStateToHistory(nextFields, nextOverlays);
  }, [selected, fields, overlays, saveStateToHistory]);

  // Trigger browser download for final stitched PDF
  const handleExport = useCallback(async () => {
    if (!doc) return;
    setExporting(true);
    setExportError(null);
    
    try {
      // Map out local 'id' field as backend expects raw schema properties
      const body = {
        pdf_name: doc.pdf_name,
        fields: fields.map(({ id, ...rest }) => rest),
        overlays: overlays.map(({ id, ...rest }) => rest),
      };
      
      const res = await fetch('/api/list/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error al exportar documento.');
      }
      
      const blob = await res.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `LIST_${doc.original_name.split('.')[0]}_editado.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      console.error('Export error: ', err);
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }, [doc, fields, overlays]);

  // Save current arrangement as a template schema
  const handleSaveTemplate = useCallback(async (templateName) => {
    if (!doc) return;
    setSavingTemplate(true);
    
    try {
      const body = {
        name: templateName || `Plantilla - ${doc.original_name}`,
        pdf_name: doc.pdf_name,
        fields: fields.map(({ id, ...rest }) => rest),
        overlays: overlays.map(({ id, ...rest }) => rest),
      };
      
      const res = await fetch('/api/list/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error al guardar plantilla.');
      }
      
      const result = await res.json();
      alert(`¡Plantilla guardada con éxito!\nID de Plantilla: ${result.template_id}`);
    } catch (err) {
      alert(`Error al guardar plantilla: ${err.message}`);
    } finally {
      setSavingTemplate(false);
    }
  }, [doc, fields, overlays]);

  // Load configuration from existing template UUID
  const handleLoadTemplate = useCallback(async (templateId) => {
    if (!templateId) return;
    try {
      const res = await fetch(`/api/list/templates/${templateId}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error al obtener plantilla.');
      }
      
      const template = await res.json();
      
      // Map fields adding unique React IDs
      const loadedFields = (template.fields || []).map((f, idx) => ({
        id: `field_loaded_${idx}_${Date.now()}`,
        ...f
      }));
      
      const loadedOverlays = (template.overlays || []).map((o, idx) => ({
        id: `overlay_loaded_${idx}_${Date.now()}`,
        ...o
      }));
      
      setFields(loadedFields);
      setOverlays(loadedOverlays);
      setSelected(null);
      saveStateToHistory(loadedFields, loadedOverlays);
      alert(`Plantilla "${template.name}" cargada correctamente.`);
    } catch (err) {
      alert(`Error al cargar plantilla: ${err.message}`);
    }
  }, [saveStateToHistory]);

  const selectedItem = selected
    ? (fields.find(f => f.id === selected) || overlays.find(o => o.id === selected))
    : null;

  const isFieldSelected = selected ? fields.some(f => f.id === selected) : false;
  const isOverlaySelected = selected ? overlays.some(o => o.id === selected) : false;

  // Viewport hotkey listeners (e.g. Delete, Backspace, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeEl = document.activeElement;
      const isInput = activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable;
      
      if (isInput) return; // ignore when typing

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selected) {
          deleteSelected();
        }
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'y' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, deleteSelected, handleUndo, handleRedo]);

  if (!doc) {
    return <UploadScreen onUpload={handleUpload} />;
  }

  return (
    <div className="app-shell">
      <Toolbar
        docName={doc.original_name}
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        zoom={zoom}
        setZoom={setZoom}
        currentPage={currentPage}
        numPages={numPages}
        setCurrentPage={setCurrentPage}
        onExport={handleExport}
        exporting={exporting}
        onSaveTemplate={handleSaveTemplate}
        onLoadTemplate={handleLoadTemplate}
        savingTemplate={savingTemplate}
        onNew={() => setDoc(null)}
        exportError={exportError}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />
      <div className="app-body">
        <LeftPanel
          fields={fields}
          overlays={overlays}
          selected={selected}
          setSelected={setSelected}
          currentPage={currentPage}
        />
        <EditorCanvas
          pdfUrl={doc.pdf_url}
          fields={fields}
          overlays={overlays}
          selected={selected}
          setSelected={setSelected}
          activeTool={activeTool}
          zoom={zoom}
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          setNumPages={setNumPages}
          pageScale={pageScale}
          setPageScale={setPageScale}
          addField={addField}
          addOverlay={addOverlay}
          updateField={updateField}
          updateOverlay={updateOverlay}
          onDelete={deleteSelected}
        />
        <RightPanel
          selected={selectedItem}
          isField={isFieldSelected}
          isOverlay={isOverlaySelected}
          updateField={(upd) => selected && updateField(selected, upd, true)}
          updateOverlay={(upd) => selected && updateOverlay(selected, upd, true)}
          onDelete={deleteSelected}
        />
      </div>
    </div>
  );
}
