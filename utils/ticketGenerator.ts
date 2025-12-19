import { Prescription, CartItem } from '../types';
import { formatCurrency } from './formatter';

interface TicketData {
    orderId: string;
    saleDateTime: string;
    branchName: string;
    customerName: string;
    sellerName: string;
    convenio?: string;
    total: number;
    amountPaid?: number; // abono
    prescription: Prescription;
    frame?: CartItem;
    type: 'sale' | 'quote';
    expiryDate?: string;
}

const generateRxTable = (prescription: Prescription): string => {
    const hasFarVision = prescription.rightEye.sph !== 0 || prescription.rightEye.cyl !== 0 || prescription.leftEye.sph !== 0 || prescription.leftEye.cyl !== 0;

    if (!hasFarVision && (!prescription.selectedLenses || prescription.selectedLenses.every(l => l.type !== 'Lentes de Contacto'))) {
        return '<p>No se especificó receta de anteojos.</p>';
    }

    // Fix: Safely access prescription.add with a fallback to 0 to prevent runtime errors.
    const addValue = prescription.add || 0;
    const hasAdd = addValue > 0;

    return `
        <table class="rx-table">
            <thead>
                <tr><th></th><th>ESF</th><th>CIL</th><th>EJE</th></tr>
            </thead>
            <tbody>
                <tr><td class="eye">OD Lejos</td><td>${prescription.rightEye.sph.toFixed(2)}</td><td>${prescription.rightEye.cyl.toFixed(2)}</td><td>${prescription.rightEye.axis}</td></tr>
                <tr><td class="eye">OI Lejos</td><td>${prescription.leftEye.sph.toFixed(2)}</td><td>${prescription.leftEye.cyl.toFixed(2)}</td><td>${prescription.leftEye.axis}</td></tr>
                ${hasAdd ? `
                <tr><td colspan="4" class="add-row"><strong>ADD: ${addValue.toFixed(2)}</strong></td></tr>
                <tr><td class="eye">OD Cerca</td><td>${(prescription.rightEye.sph + addValue).toFixed(2)}</td><td>${prescription.rightEye.cyl.toFixed(2)}</td><td>${prescription.rightEye.axis}</td></tr>
                <tr><td class="eye">OI Cerca</td><td>${(prescription.leftEye.sph + addValue).toFixed(2)}</td><td>${prescription.leftEye.cyl.toFixed(2)}</td><td>${prescription.leftEye.axis}</td></tr>
                ` : ''}
            </tbody>
        </table>
    `;
}

export const generateTicketHtml = (data: TicketData): string => {
    const { orderId, saleDateTime, branchName, customerName, sellerName, convenio, total, amountPaid, prescription, frame, type, expiryDate } = data;

    const isQuote = type === 'quote';
    const title = isQuote ? 'Cotización' : 'Ticket de Venta';
    const abono = amountPaid ?? (isQuote ? 0 : total);
    const saldo = total - abono;

    const lensDetails = prescription.selectedLenses?.filter(l => l.type === 'Lentes').map(l => l.name).join(', ') 
        || (prescription.stockLensDetails ? 
            `${prescription.stockLensDetails.foco || ''} ${prescription.stockLensDetails.material || ''} ${prescription.stockLensDetails.tratamientos?.join(', ')}`.trim()
            : 'Cristales según receta');
    
    const frameName = frame ? frame.name : 'Armazón del cliente';

    const html = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>${title}</title>
            <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"></script>
            <style>
                @media print {
                    @page {
                        margin: 0;
                    }
                    body {
                        margin: 0.5cm;
                    }
                }
                body {
                    font-family: 'Courier New', Courier, monospace;
                    width: 280px; /* Ancho estándar de impresora térmica */
                    font-size: 10px;
                    line-height: 1.4;
                    color: #000;
                }
                .ticket {
                    width: 100%;
                }
                .header, .center {
                    text-align: center;
                }
                div.center { /* This targets the div wrapping the canvas */
                    display: flex;
                    justify-content: center;
                }
                .header h1 {
                    font-size: 14px;
                    margin: 0;
                    font-weight: bold;
                }
                p {
                    margin: 2px 0;
                }
                .divider {
                    border-top: 1px dashed #000;
                    margin: 5px 0;
                }
                .section-title {
                    font-weight: bold;
                    text-transform: uppercase;
                    margin-top: 8px;
                    margin-bottom: 4px;
                }
                .info-grid {
                    display: grid;
                    grid-template-columns: 80px 1fr;
                    gap: 1px;
                }
                .info-grid .label {
                    font-weight: bold;
                }
                .rx-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 5px;
                }
                .rx-table th, .rx-table td {
                    border: 1px solid #000;
                    padding: 2px;
                    text-align: center;
                }
                 .rx-table .eye {
                    font-weight: bold;
                    text-align: left;
                    padding-left: 4px;
                }
                .rx-table .add-row {
                    text-align: center;
                    font-weight: bold;
                    border: 1px solid #000;
                }
                .totals {
                    margin-top: 10px;
                    text-align: right;
                }
                .totals p {
                    font-size: 12px;
                    font-weight: bold;
                    margin: 3px 0;
                }
                .observations-box {
                    border: 1px solid #000;
                    height: 80px;
                    margin-top: 10px;
                    padding: 4px;
                }
            </style>
        </head>
        <body>
            <div class="ticket">
                <div class="header">
                    <h1>Bono Ópticas</h1>
                    <p>${branchName}</p>
                    <p>${saleDateTime}</p>
                    ${isQuote && expiryDate ? `<p>Válida hasta: ${new Date(expiryDate).toLocaleDateString('es-CL', { timeZone: 'UTC' })}</p>` : ''}
                </div>

                <div class="divider"></div>
                
                <div class="info-grid">
                    <span class="label">${isQuote ? 'Nº Cotización:' : 'Nº Orden:'}</span><span>${orderId}</span>
                    <span class="label">Cliente:</span><span>${customerName}</span>
                    <span class="label">Vendedor:</span><span>${sellerName}</span>
                    ${convenio ? `<span class="label">Convenio:</span><span>${convenio}</span>` : ''}
                </div>
                
                <p class="section-title">Receta</p>
                ${generateRxTable(prescription)}
                
                <p class="section-title">Detalles del Trabajo</p>
                <div class="info-grid">
                    <span class="label">Cristal:</span><span>${lensDetails}</span>
                    <span class="label">Armazón:</span><span>${frameName}</span>
                    <span class="label">Oftalmólogo:</span><span>${prescription.ophthalmologistName}</span>
                </div>

                ${!isQuote ? `
                <div class="totals">
                    <p>TOTAL: ${formatCurrency(total)}</p>
                    <p>ABONO: ${formatCurrency(abono)}</p>
                    <p>SALDO: ${formatCurrency(saldo)}</p>
                </div>
                ` : `
                <div class="totals">
                    <p>TOTAL COTIZADO: ${formatCurrency(total)}</p>
                </div>
                `}

                <p class="section-title">Observaciones</p>
                <div class="observations-box"></div>
                
                <div class="divider"></div>

                <div class="center">
                    <canvas id="barcode"></canvas>
                </div>

                <p class="center">${isQuote ? 'Cotización válida por 30 días.' : '¡Gracias por su compra!'}</p>
            </div>
            <script>
                try {
                    JsBarcode("#barcode", "${orderId}", {
                        format: "CODE128",
                        width: 2,
                        height: 50,
                        displayValue: true,
                        fontSize: 12,
                        margin: 10
                    });
                } catch (e) {
                    console.error("Error generating barcode:", e);
                    const barcodeContainer = document.getElementById('barcode');
                    if (barcodeContainer) {
                        barcodeContainer.outerHTML = '<p style="text-align:center;color:red;">Error al generar código</p><p style="text-align:center;">${orderId}</p>';
                    }
                }
            </script>
        </body>
        </html>
    `;
    return html;
};