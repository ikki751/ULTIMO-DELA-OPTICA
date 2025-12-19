
import JsBarcode from 'jsbarcode';

export const printHtml = (htmlContent: string) => {
    // Abre una nueva ventana. 'height' y 'width' son solo referenciales.
    const printWindow = window.open('', '_blank', 'height=600,width=400');
    
    if (printWindow) {
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.focus();

        // Se usa un timeout para dar tiempo al navegador a renderizar el contenido antes de imprimir.
        setTimeout(() => {
            printWindow.print();
            
            // Intenta cerrar la ventana después de imprimir (puede ser bloqueado por el navegador).
            printWindow.onafterprint = () => printWindow.close();
        }, 250);
    } else {
        alert('No se pudo abrir la ventana de impresión. Por favor, deshabilite el bloqueador de ventanas emergentes para este sitio.');
    }
};

export const printBarcode = (sku: string, productName: string, quantity: number = 1) => {
    const canvas = document.createElement('canvas');
    const isEAN13 = /^\d{13}$/.test(sku);
    const format = isEAN13 ? "EAN13" : "CODE128";

    try {
        JsBarcode(canvas, sku, {
            format: format,
            width: 2,
            height: 60,
            displayValue: true,
            fontSize: 14,
            margin: 10,
            textMargin: 0
        });
        const dataUrl = canvas.toDataURL("image/png");

        // Generate the HTML for the labels based on quantity
        const labelsHtml = Array.from({ length: quantity }).map(() => `
            <div class="label-container">
                <h3>${productName}</h3>
                <img src="${dataUrl}" />
            </div>
        `).join('');

        const html = `
            <html>
            <head>
                <title>Etiqueta ${sku}</title>
                <style>
                    body { font-family: sans-serif; text-align: center; margin: 0; padding: 0; }
                    .label-container { 
                        padding: 10px; 
                        display: block; 
                        max-width: 300px;
                        margin: 0 auto;
                        page-break-after: always; /* Ensure each label is on a new "page" for thermal printers */
                        border-bottom: 1px dashed #eee; /* Visual separator for screen */
                    }
                    .label-container:last-child {
                        page-break-after: auto;
                        border-bottom: none;
                    }
                    h3 { margin: 0 0 5px 0; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
                    img { max-width: 100%; height: auto; }
                    
                    @media print {
                        .label-container {
                            border-bottom: none;
                            height: 100vh; /* Optional: force height for continuous feed if needed */
                            display: flex;
                            flex-direction: column;
                            justify-content: center;
                            align-items: center;
                        }
                    }
                </style>
            </head>
            <body>
                ${labelsHtml}
            </body>
            </html>
        `;
        printHtml(html);
    } catch (e) {
        console.error("Error generating barcode", e);
        alert(`Error generando el código de barras ${format}. Verifique que el SKU sea válido para este formato.`);
    }
};
