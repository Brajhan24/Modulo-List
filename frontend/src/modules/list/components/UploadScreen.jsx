import { useState, useCallback } from 'react'
import { UploadCloud, FileText, AlertCircle } from 'lucide-react'
import './UploadScreen.css'

export default function UploadScreen({ onUpload }) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)

  const processFile = useCallback(async (file) => {
    if (!file) return;
    
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    const allowed = ['.pdf', '.docx', '.xlsx'];
    
    if (!allowed.includes(ext)) {
      setError(`Formato no soportado. Formatos válidos: ${allowed.join(', ')}`);
      return;
    }
    
    // Client-side limit: 25MB
    if (file.size > 25 * 1024 * 1024) {
      setError("El archivo supera el tamaño máximo permitido de 25 MB.");
      return;
    }
    
    setError(null);
    setUploading(true);
    
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch('/api/list/upload', {
        method: 'POST',
        body: formData,
      });
      
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Error al subir y procesar el documento.');
      }
      
      const data = await res.json();
      onUpload(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }, [onUpload]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, [processFile]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="upload-screen animate-fade">
      <div className="upload-container glass">
        <div className="upload-header">
          <h1 className="logo-text">LIST</h1>
          <p className="subtitle">Editor Visual y Estampado Documental SaaS</p>
        </div>

        <div
          className={`dropzone ${dragging ? 'drag-active' : ''} ${uploading ? 'upload-processing' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !uploading && document.getElementById('file-input-id').click()}
        >
          <input
            id="file-input-id"
            type="file"
            accept=".pdf,.docx,.xlsx"
            style={{ display: 'none' }}
            onChange={handleFileChange}
            disabled={uploading}
          />

          {uploading ? (
            <div className="processing-wrapper">
              <div className="spinner-large" />
              <h3>Procesando documento...</h3>
              <p>Esto puede tardar unos segundos si se requiere conversión LibreOffice</p>
            </div>
          ) : (
            <div className="dropzone-content">
              <div className="icon-glow">
                <UploadCloud className="upload-icon-svg" />
              </div>
              <h3>Arrastra tu archivo aquí</h3>
              <p className="highlight">o haz clic para explorar en tu equipo</p>
              <div className="supported-formats">
                <span className="badge docx">Word (.docx)</span>
                <span className="badge xlsx">Excel (.xlsx)</span>
                <span className="badge pdf">PDF (.pdf)</span>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="error-banner">
            <AlertCircle className="error-icon" />
            <span>{error}</span>
          </div>
        )}

        <div className="upload-footer">
          <p>Máximo 25 MB por archivo • Los archivos se eliminan automáticamente tras 24 horas</p>
        </div>
      </div>
    </div>
  )
}
