

import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';
import { Customer, CartItem, Prescription, Branch } from '../types';
import { formatCurrency } from './formatter';
import JsBarcode from 'jsbarcode';

const loadImageAsBase64 = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous'; // Required for loading images from different origins
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return reject(new Error('Canvas context not available'));
        }

        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = (error) => {
            reject(new Error(`Failed to load image: ${error}`));
        };
        img.src = url;
    });
};


interface QuotePdfData {
    quoteId: string;
    customer: Partial<Customer>;
    cart: CartItem[];
    total: number;
    prescription: Prescription;
    logoUrl: string | null;
    branch: Branch | undefined;
}

export const generateQuotePdf = async (data: QuotePdfData) => {
    const { quoteId, customer, cart, total, prescription, logoUrl, branch } = data;
    const doc = new jsPDF();
    const today = new Date();
    const expirationDate = new Date();
    expirationDate.setDate(today.getDate() + 30); // Quote valid for 30 days
    let currentY = 85;

    // --- Header with Logo ---
    if (logoUrl) {
        try {
            const base64Image = await loadImageAsBase64(logoUrl);
            const imgProps = doc.getImageProperties(base64Image);
            const imgWidth = 40;
            const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
            doc.addImage(base64Image, 'PNG', 15, 10, imgWidth, imgHeight);
        } catch (error) {
            console.error("Failed to load image for PDF. Falling back to text.", error);
            doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
        }
    } else {
        doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
    }
    
    // --- Document Title & Barcode ---
    doc.setFontSize(22).setFont('helvetica', 'bold').text('Cotización', 195, 20, { align: 'right' });

    const canvas = document.createElement('canvas');
    try {
        JsBarcode(canvas, quoteId, {
            format: "CODE128",
            width: 1.5,
            height: 40,
            displayValue: true,
            fontSize: 10,
            margin: 0,
            textMargin: 0,
        });
        const barcodeDataUrl = canvas.toDataURL('image/png');
        doc.addImage(barcodeDataUrl, 'PNG', 145, 22, 50, 15);
    } catch (e) {
        console.error("Could not generate barcode.", e);
        doc.setFontSize(10).setFont('helvetica', 'normal').text(`Nº: ${quoteId}`, 195, 26, { align: 'right' }); // Fallback
    }

    
    // --- Branch and Date Info ---
    doc.setFontSize(10).setTextColor(100);
    if(branch) {
        doc.text(branch.name, 15, 40);
        doc.text(branch.address, 15, 45);
        doc.text(branch.phone, 15, 50);
    }
    
    doc.text(`Fecha: ${today.toLocaleDateString('es-CL')}`, 195, 45, { align: 'right' });
    doc.text(`Válida hasta: ${expirationDate.toLocaleDateString('es-CL')}`, 195, 50, { align: 'right' });


    // --- Customer Info ---
    doc.setDrawColor(200);
    doc.line(15, 55, 195, 55);
    doc.setFontSize(12).setFont('helvetica', 'bold').text('Cliente:', 15, 62);
    doc.setFontSize(11).setFont('helvetica', 'normal');
    doc.text(customer.name || '', 17, 69);
    doc.text(`RUT: ${customer.rut || 'N/A'}`, 17, 75);
    doc.text(`Email: ${customer.email || 'N/A'}`, 100, 75);
    doc.line(15, 82, 195, 82);

    // --- Prescription Summary ---
    if (prescription) {
        const rxSummaryBody = [
            ['Ojo Derecho (OD)', `${prescription.rightEye.sph.toFixed(2)} / ${prescription.rightEye.cyl.toFixed(2)} / ${prescription.rightEye.axis}°`],
            ['Ojo Izquierdo (OI)', `${prescription.leftEye.sph.toFixed(2)} / ${prescription.leftEye.cyl.toFixed(2)} / ${prescription.leftEye.axis}°`],
        ];
        // Fix: Safely access prescription.add with a fallback to 0 to prevent runtime errors.
        if ((prescription.add || 0) > 0) {
            rxSummaryBody.push(['Adición (ADD)', `+${(prescription.add || 0).toFixed(2)}`]);
        }
        autoTable(doc, {
            startY: currentY,
            head: [['Resumen de su Receta']],
            body: rxSummaryBody,
            theme: 'striped',
            headStyles: { fillColor: '#f9fafb', textColor: '#111827', fontStyle: 'bold' },
            columnStyles: { 0: { fontStyle: 'bold' } },
            styles: { fontSize: 9 }
        });
        currentY = (doc as any).lastAutoTable.finalY + 8;
    }

    // --- Items Table ---
    const tableColumn = ["Cant.", "Producto", "Tipo", "Precio Unitario", "Subtotal"];
    const tableRows = cart.map(item => {
        const itemPrice = item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0);
        return [
            item.quantity,
            item.name,
            item.type,
            formatCurrency(itemPrice),
            formatCurrency(itemPrice * item.quantity),
        ];
    });

    autoTable(doc, {
        startY: currentY,
        head: [tableColumn],
        body: tableRows,
        theme: 'striped',
        headStyles: { fillColor: [0, 167, 157], halign: 'center' },
        styles: { fontSize: 10, cellPadding: 2.5 },
        columnStyles: { 
            0: { halign: 'center' },
            3: { halign: 'right' },
            4: { halign: 'right' },
        },
        didDrawPage: (data: any) => {
            // --- Total ---
            const finalY = (data.cursor?.y || 0) + 5;
            doc.setFontSize(12).setFont('helvetica', 'bold');
            doc.text('Total Cotización:', 140, finalY, { align: 'right' });
            doc.setFontSize(14).setTextColor(0, 167, 157).text(formatCurrency(total), 195, finalY, { align: 'right' });

            // --- Footer ---
            const pageHeight = doc.internal.pageSize.getHeight();
            doc.setLineWidth(0.3).line(15, pageHeight - 20, 195, pageHeight - 20);
            doc.setFontSize(9).setTextColor(150);
            doc.text('Esta es una cotización y no representa una venta final. Los precios y la disponibilidad de productos pueden variar.', 105, pageHeight - 15, { align: 'center' });
        }
    });


    // --- Save PDF ---
    const sanitizedName = customer.name?.replace(/ /g, '_') || 'Cliente';
    doc.save(`Cotizacion_${sanitizedName}_${today.toISOString().split('T')[0]}.pdf`);
};