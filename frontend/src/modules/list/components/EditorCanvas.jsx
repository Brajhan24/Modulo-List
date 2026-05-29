import { useRef, useState, useEffect, useCallback } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

import DraggableField from './DraggableField.jsx'
import DraggableOverlay from './DraggableOverlay.jsx'
import { pdfToHtml, htmlToPdf, getScaleFactors } from '../utils/coords.js'
import './EditorCanvas.css'

import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function EditorCanvas({
  pdfUrl,
  fields,
  overlays,
  selected,
  setSelected,
  activeTool,
  zoom,
  currentPage,
  setCurrentPage,
  setNumPages,
  pageScale,
  setPageScale,
  addField,
  addOverlay,
  updateField,
  updateOverlay,
  onDelete
}) {
  const pageContainerRef = useRef(null);
  const [cursorStyle, setCursorStyle] = useState('default');
  const [pdfError, setPdfError] = useState(null);
  const [numPages, setNumPagesLocal] = useState(0);
  
  // Track page size in pixels at zoom 1.0 (to translate clicks accurately)
  const [pageSizePx, setPageSizePx] = useState({ width: 1, height: 1 });
  
  // Set cursor shape based on selected tool
  useEffect(() => {
    const cursorMap = {
      select: 'default',
      text: 'crosshair',
      overlay: 'crosshair'
    };
    setCursorStyle(cursorMap[activeTool] || 'default');
  }, [activeTool]);

  // Handle page click to place fields or shapes
  const handlePageClick = useCallback((e, pageNum) => {
    const targetPage = pageNum !== undefined ? pageNum : currentPage;
    if (pageNum !== undefined && pageNum !== currentPage) {
      setCurrentPage(pageNum);
    }

    if (activeTool === 'select') {
      // Clear selection if clicking directly on the page background
      if (e.target === e.currentTarget || e.target.classList.contains('elements-layer')) {
        setSelected(null);
      }
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const htmlX = e.clientX - rect.left;
    const htmlY = e.clientY - rect.top;

    // Convert pixels to native PDF points
    const pdfCoords = htmlToPdf(
      htmlX,
      htmlY,
      1, // we pass dummy width/height to get top-left coordinate
      1,
      pageScale.scaleX,
      pageScale.scaleY,
      zoom
    );

    // Apply offset so the element is placed centered under the cursor
    if (activeTool === 'text') {
      const defaultWidthPt = 150;
      const defaultHeightPt = 24;
      const centeredX = pdfCoords.x - (defaultWidthPt / 2);
      const centeredY = pdfCoords.y - (defaultHeightPt / 2);
      
      addField(targetPage - 1, Math.max(0, centeredX), Math.max(0, centeredY));
    } else if (activeTool === 'overlay') {
      const defaultWidthPt = 120;
      const defaultHeightPt = 30;
      const centeredX = pdfCoords.x - (defaultWidthPt / 2);
      const centeredY = pdfCoords.y - (defaultHeightPt / 2);
      
      addOverlay(targetPage - 1, Math.max(0, centeredX), Math.max(0, centeredY));
    }
  }, [activeTool, zoom, currentPage, pageScale, addField, addOverlay, setSelected, setCurrentPage]);

  const onDocLoaded = useCallback(({ numPages: np }) => {
    setNumPagesLocal(np);
    setNumPages(np);
  }, [setNumPages]);

  const originalSizeRef = useRef({ width: 595.27, height: 841.89 });

  const onPageLoadSuccess = useCallback((page) => {
    const originalWidth = page.originalWidth;
    const originalHeight = page.originalHeight;
    originalSizeRef.current = { width: originalWidth, height: originalHeight };

    // Measure the actual rendered DOM container of react-pdf to get absolute CSS pixels
    setTimeout(() => {
      const pageEl = document.querySelector('.react-pdf__Page');
      if (pageEl) {
        const rect = pageEl.getBoundingClientRect();
        // Divide by the current CSS scale zoom factor to obtain unzoomed dimensions
        const renderWidth = rect.width / zoom;
        const renderHeight = rect.height / zoom;

        setPageSizePx({ width: renderWidth, height: renderHeight });
        const scales = getScaleFactors(originalWidth, originalHeight, renderWidth, renderHeight);
        setPageScale(scales);
      } else {
        const renderWidth = page.width;
        const renderHeight = page.height;
        setPageSizePx({ width: renderWidth, height: renderHeight });
        const scales = getScaleFactors(originalWidth, originalHeight, renderWidth, renderHeight);
        setPageScale(scales);
      }
    }, 150);
  }, [zoom, setPageSizePx, setPageScale]);

  return (
    <main className="editor-canvas" style={{ cursor: cursorStyle }}>
      <div className="scroll-viewport">
        <div
          className="canvas-container"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
        >
          <Document
            file={pdfUrl}
            onLoadSuccess={(pdf) => {
              setPdfError(null);
              onDocLoaded(pdf);
            }}
            onLoadError={(err) => {
              console.error("React-PDF error:", err);
              setPdfError(err);
            }}
            loading={
              <div className="document-loading">
                <div className="spinner-large" />
                <span>Cargando documento...</span>
              </div>
            }
            error={
              <div className="document-error">
                <h3>Error al cargar PDF</h3>
                <p>{pdfError ? `Detalle: ${pdfError.message}` : "No se pudo establecer conexión con el archivo. Comprueba que el backend esté en ejecución."}</p>
              </div>
            }
          >
            {numPages > 0 ? (
              Array.from(new Array(numPages), (el, index) => {
                const pageNum = index + 1;
                return (
                  <div
                    key={pageNum}
                    className="pdf-page-wrapper"
                    onClick={(e) => handlePageClick(e, pageNum)}
                  >
                    {/* react-pdf page layer */}
                    <Page
                      pageNumber={pageNum}
                      onLoadSuccess={pageNum === 1 ? onPageLoadSuccess : undefined}
                      renderTextLayer={true}
                      renderAnnotationLayer={false}
                      loading=""
                    />

                    {/* Elements Overlay Layer (HTML overlays placed on top of PDF canvas) */}
                    <div className="elements-layer">
                      {/* 1. Overlays / Cover rectangles */}
                      {overlays
                        .filter(o => o.page === pageNum - 1)
                        .map(o => {
                          // Convert points to UI pixels at scale
                          const bounds = pdfToHtml(
                            o.x,
                            o.y,
                            o.width,
                            o.height,
                            pageScale.scaleX,
                            pageScale.scaleY,
                            1.0 // coordinates here are unzoomed; zoom is applied to container transform
                          );
                          
                          return (
                            <DraggableOverlay
                              key={o.id}
                              overlay={o}
                              bounds={bounds}
                              selected={selected === o.id}
                              onSelect={() => {
                                setSelected(o.id);
                                setCurrentPage(pageNum);
                              }}
                              onUpdate={(upd, commit) => updateOverlay(o.id, upd, commit)}
                              pageScale={pageScale}
                              zoom={zoom}
                              onDelete={onDelete}
                            />
                          );
                        })
                      }

                      {/* 2. Text Fields */}
                      {fields
                        .filter(f => f.page === pageNum - 1)
                        .map(f => {
                          const bounds = pdfToHtml(
                            f.x,
                            f.y,
                            f.width,
                            f.height,
                            pageScale.scaleX,
                            pageScale.scaleY,
                            1.0
                          );
                          
                          // bounds.width and bounds.height are already the element dimensions
                          const renderWidth = bounds.width;
                          const renderHeight = bounds.height;

                          return (
                            <DraggableField
                              key={f.id}
                              field={f}
                              left={bounds.left}
                              top={bounds.top}
                              width={renderWidth}
                              height={renderHeight}
                              selected={selected === f.id}
                              onSelect={() => {
                                setSelected(f.id);
                                setCurrentPage(pageNum);
                              }}
                              onUpdate={(upd, commit) => updateField(f.id, upd, commit)}
                              pageScale={pageScale}
                              zoom={zoom}
                              onDelete={onDelete}
                            />
                          );
                        })
                      }
                    </div>
                  </div>
                );
              })
            ) : (
              <div
                className="pdf-page-wrapper"
                ref={pageContainerRef}
                onClick={handlePageClick}
              >
                <Page
                  pageNumber={1}
                  onLoadSuccess={onPageLoadSuccess}
                  renderTextLayer={true}
                  renderAnnotationLayer={false}
                  loading=""
                />
              </div>
            )}
          </Document>
        </div>
      </div>
      
      <div className="canvas-footer-hint">
        {activeTool === 'text' && <span>Haz clic en cualquier parte de la página para colocar un campo de texto</span>}
        {activeTool === 'overlay' && <span>Haz clic para añadir un recuadro de ocultación</span>}
        {activeTool === 'select' && selected && (
          <span>
            Arrastra el elemento para moverlo • Usa los tiradores para redimensionar • Pulsa <kbd>Delete</kbd> para borrar
          </span>
        )}
        {activeTool === 'select' && !selected && <span>Herramienta Selección: Haz clic en un elemento para editarlo</span>}
      </div>
    </main>
  );
}
