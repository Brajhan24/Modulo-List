# Módulo LIST — Editor Visual de Documentos SaaS (Versión 1)

Este módulo es una solución para la visualización, colocación visual de campos interactivos (overlays) y exportación final de documentos PDF, Word y Excel en una arquitectura SaaS.

---

## 1. Arquitectura de Carpetas y Componentes

La distribución de archivos en `Version1` se organiza de forma que exista un desacoplamiento claro entre la lógica de backend (FastAPI + PyMuPDF + LibreOffice CLI) y la interfaz de usuario en el frontend (React + Vite + react-pdf):

```
Version1/
├── README.md                # Esta guía técnica de arquitectura y operación
├── backend/                 # API FastAPI (Puerto 8000)
│   ├── app/
│   │   ├── main.py          # Enrutamiento, CORS, Endpoints de API y Tareas de Fondo
│   │   ├── core/
│   │   │   └── config.py    # Límites de tamaño, carpetas e inicialización
│   │   ├── schemas/
│   │   │   └── document.py  # Validación de payloads mediante Pydantic (Campos, Overlays)
│   │   ├── services/
│   │   │   ├── converter.py  # Conversión DOCX/XLSX a PDF vía LibreOffice Headless
│   │   │   └── pdf_editor.py # Estampado de cajas de texto y coberturas con PyMuPDF
│   │   └── utils/
│   │       └── temp_storage.py # Daemon de fondo para limpieza de temporales antiguos
│   └── requirements.txt
└── frontend/                # SPA React
    ├── index.html
    ├── vite.config.js       # Configuración del compilador y proxies locales de dev
    ├── package.json
    └── src/
        ├── main.jsx
        ├── App.jsx          # Coordinador central de estado (con Undo/Redo)
        ├── App.css
        ├── index.css        # Estilos globales y tokens del tema Dark Mode
        ├── components/
        │   ├── UploadScreen.jsx   # Drag & Drop y llamadas de subida
        │   ├── UploadScreen.css
        │   ├── Toolbar.jsx        # Acciones de herramientas, navegación y zoom
        │   ├── Toolbar.css
        │   ├── LeftPanel.jsx      # Panel de capas/elementos activos por página
        │   ├── LeftPanel.css
        │   ├── EditorCanvas.jsx   # Renderizado de PDF e integración de eventos mouse
        │   ├── EditorCanvas.css
        │   ├── DraggableField.jsx # Campo de texto draggable y resizable
        │   ├── DraggableOverlay.jsx # Máscara/cobertura draggable y resizable
        │   └── DraggableElement.css # Estilos compartidos de drag & resize
        └── utils/
            └── coords.js    # Utilidad matemática para traducción HTML <-> PDF points
```

---

## 2. Comunicación de la API (Modelos JSON)

El frontend y el backend interactúan mediante llamadas JSON estándar.

### 2.1. Metadatos de Archivo (POST `/api/upload`)
* **Request**: Multipart Form-data con clave `file`.
* **Response**:
  ```json
  {
    "file_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "original_name": "contrato.docx",
    "pdf_name": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.pdf",
    "pdf_url": "/api/pdf/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.pdf"
  }
  ```

### 2.2. Payload de Exportación (POST `/api/export`)
* **Request**:
  ```json
  {
    "pdf_name": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.pdf",
    "fields": [
      {
        "page": 0,
        "x": 100.5,
        "y": 200.0,
        "width": 150.0,
        "height": 24.0,
        "text": "Texto a estampar",
        "font_family": "Helvetica",
        "font_size": 12,
        "font_color": [0.0, 0.0, 0.0],
        "bg_color": [1.0, 1.0, 1.0]
      }
    ],
    "overlays": [
      {
        "page": 0,
        "x": 50.0,
        "y": 150.0,
        "width": 200.0,
        "height": 30.0,
        "color": [1.0, 1.0, 1.0]
      }
    ]
  }
  ```
* **Response**: Descarga directa del archivo binario (`application/pdf`).

---

## 3. Sincronización de Coordenadas HTML y PDF (Zoom Sin Pérdida de Precisión)

### 3.1. El Desafío
El tamaño de la página que el usuario ve en la pantalla varía continuamente debido al nivel de zoom o al tamaño del monitor (medido en píxeles HTML). Sin embargo, el PDF tiene un tamaño fijo definido en su estructura interna en **puntos tipográficos (points)** ($1 \text{ pt} = 1/72 \text{ de pulgada}$). Si guardamos las coordenadas en píxeles del navegador, al cambiar de zoom o de pantalla el elemento se desalineará completamente.

### 3.2. La Solución
El editor LIST almacena todas las posiciones internas del estado (`fields` y `overlays`) exclusivamente en **PDF points**. El ciclo de vida de una coordenada es el siguiente:

1. **Lectura de la Escala Original**:
   Cuando `react-pdf` carga una página, expone el viewport original. De él obtenemos:
   * El tamaño original en puntos (por ejemplo, A4 es $595.27 \times 841.89$ pt).
   * El tamaño de renderizado en HTML en zoom 1.0 (por ejemplo, $793.7 \times 1122.5$ px).
   * Calculamos las constantes de relación de escala:
     $$\text{scaleX} = \frac{\text{original\_width\_pt}}{\text{render\_width\_px}}$$
     $$\text{scaleY} = \frac{\text{original\_height\_pt}}{\text{render\_height\_px}}$$

2. **Traducción de Coordenadas de Pantalla a PDF**:
   Al arrastrar o redimensionar un elemento, obtenemos el desplazamiento relativo al contenedor de la página en píxeles y el nivel de zoom actual (`zoom`). Calculamos la posición real en PDF points:
   $$\text{pdfX} = \frac{\text{htmlX}}{\text{zoom}} \times \text{scaleX}$$
   $$\text{pdfY} = \frac{\text{htmlY}}{\text{zoom}} \times \text{scaleY}$$
   $$\text{pdfWidth} = \frac{\text{htmlWidth}}{\text{zoom}} \times \text{scaleX}$$
   $$\text{pdfHeight} = \frac{\text{htmlHeight}}{\text{zoom}} \times \text{scaleY}$$

3. **Posicionamiento en Pantalla**:
   Para pintar el elemento sobre la página, realizamos la operación inversa. Dado que el contenedor principal de la página ya aplica una transformación CSS `scale(zoom)`, posicionamos el elemento a escala de zoom 1.0, y el motor de renderizado del navegador se encarga de escalarlo de forma nativa por hardware (GPU):
   $$\text{cssLeft} = \frac{\text{pdfX}}{\text{scaleX}} \text{ px}$$
   $$\text{cssTop} = \frac{\text{pdfY}}{\text{scaleY}} \text{ px}$$
   $$\text{cssWidth} = \frac{\text{pdfWidth}}{\text{scaleX}} \text{ px}$$
   $$\text{cssHeight} = \frac{\text{pdfHeight}}{\text{scaleY}} \text{ px}$$

*Toda esta lógica está encapsulada en la utilidad [coords.js](file:///frontend/src/utils/coords.js).*

---

## 4. Exportación Correcta de Overlays y Textos

Para que los overlays (rectángulos de cobertura) y los textos se inserten con precisión, el backend utiliza **PyMuPDF**:

* **Sobreposición de Coberturas (Overlays)**:
  Se dibuja un rectángulo cerrado relleno con el color indicado:
  ```python
  rect = fitz.Rect(ov.x, ov.y, ov.x + ov.width, ov.y + ov.height)
  page.draw_rect(rect, color=tuple(ov.color), fill=tuple(ov.color), width=0)
  ```
  Esto bloquea u oculta vectorialmente cualquier texto o imagen debajo de él.

* **Inserción de Campos de Texto**:
  En lugar de usar `insert_text` (que requiere calcular la línea base y trunca textos largos), utilizamos `insert_textbox`. Esto crea una caja contenedora que respeta el ancho de la caja en píxeles del frontend y realiza el ajuste de línea automático (auto-wrap):
  ```python
  rect = fitz.Rect(f.x, f.y, f.x + f.width, f.y + f.height)
  page.insert_textbox(
      rect,
      f.text,
      fontsize=f.font_size,
      fontname="helv", # Helvetica
      color=tuple(f.font_color),
      align=0 # Left-align
  )
  ```

---

## 5. Optimización de Rendimiento con PDFs Grandes

Cuando se trabaja con documentos de gran volumen (más de 100 páginas), es común experimentar bloqueos de navegador. Aplicamos las siguientes optimizaciones:

1. **Renderizado Diferido (Lazy Page Rendering)**:
   El editor carga únicamente la página activa en pantalla (`currentPage`) en lugar de pintar todas las páginas a la vez en el DOM. Esto reduce el consumo de RAM de la pestaña del navegador de gigabytes a solo unos megabytes.
2. **Transformaciones por Hardware (GPU)**:
   El zoom se gestiona aplicando un estilo CSS `transform: scale(zoom)` en el contenedor interno en lugar de re-renderizar el canvas del PDF con cada pequeño cambio de zoom. Esto proporciona un escalado fluido a 60 FPS.
3. **Escritura Incremental en el Backend**:
   PyMuPDF es una envoltura en C/C++ muy rápida. En lugar de descomprimir el PDF completo en memoria y volver a compilarlo, abre el documento y escribe los overlays y textos directamente sobre el flujo existente, salvando los cambios de forma incremental (`deflate=True`), lo cual reduce el consumo de memoria en el backend.

---

## 6. Instrucciones de Ejecución

### 6.1. Ejecución Local (Desarrollo)

#### Requisitos
* Python 3.10+
* Node.js 18+
* LibreOffice instalado en el sistema

#### Backend
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
python app/main.py
```
La API estará en ejecución en: `http://localhost:8000`.

#### Frontend
```bash
cd frontend
npm install
npm run dev
```
La aplicación web estará disponible en: `http://localhost:5173`.

---

## 7. Recomendaciones para Producción y Entorno SaaS

1. **Aislamiento Multi-inquilino (Multitenancy)**:
   Para un entorno de producción SaaS, no se deben almacenar los archivos en disco local de forma persistente. Se recomienda utilizar un almacenamiento de objetos compartido como **Amazon S3** o **Google Cloud Storage**. El backend descarga el PDF base a un directorio temporal (`/tmp` o memoria en RAM a través de `io.BytesIO`), aplica los cambios y lo sube inmediatamente a la nube, reduciendo la dependencia del almacenamiento del servidor.
2. **Cola de Tareas para Conversiones**:
   Si bien LibreOffice Headless es rápido, las solicitudes concurrentes de conversión de archivos XLSX/DOCX grandes pueden saturar la CPU. Se aconseja delegar las conversiones a trabajadores en segundo plano como **Celery** o **Redis Queue (RQ)**.
3. **Seguridad en la Subida de Archivos**:
   La conversión con LibreOffice Headless se ejecuta con la opción `--headless` y sin permisos de ejecución de macros (`--headless --invisible --nodefault --nofirststartwizard`). Se debe configurar un antivirus (como ClamAV) que analice los binarios antes de que el backend los procese.
4. **Almacenamiento en Caché de Vistas de PDF**:
   Para documentos estáticos que se cargan de forma repetida, se recomienda almacenar en caché las firmas de las páginas o los PDFs ya convertidos para ahorrar ciclos de CPU.
