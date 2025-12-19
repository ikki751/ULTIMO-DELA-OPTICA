

import { jsPDF } from "jspdf";
import autoTable, { RowInput } from 'jspdf-autotable';
import { Prescription, Branch } from '../types';
import { getAge } from './formatter';
import { transpose, sphericalEquivalent } from './opticalCalculations';

// Helper function to load an image from a URL and convert it to a Base64 string.
// This is necessary to embed external images into the PDF reliably.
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

export const generatePrescriptionPdf = async (prescription: Prescription, logoUrl: string | null, branch: Branch | undefined) => {
    const doc = new jsPDF();
    let finalY = 0; // Keep track of the last Y position

    // --- 1. Header with Logo and Branch Info ---
    if (logoUrl) {
        try {
            const base64Image = await loadImageAsBase64(logoUrl);
            const imgProps = doc.getImageProperties(base64Image);
            const imgWidth = 40;
            const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
            doc.addImage(base64Image, 'PNG', 15, 12, imgWidth, imgHeight);
        } catch (error) {
            console.error("Failed to load image for PDF. Falling back to text.", error);
            doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
        }
    } else {
        doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
    }

    if (branch) {
        doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(100);
        doc.text(branch.name, 195, 15, { align: 'right' });
        doc.text(branch.address, 195, 19, { align: 'right' });
        doc.text(branch.phone, 195, 23, { align: 'right' });
    }
    
    // --- 2. Document Title ---
    doc.setFontSize(20).setFont('helvetica', 'bold').setTextColor(40);
    doc.text('Ficha de Trabajo / Receta Óptica', 105, 35, { align: 'center' });
    doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(150);
    doc.text(`ID: ${prescription.id}`, 105, 41, { align: 'center' });


    // --- 3. Patient & Doctor Info ---
    const age = getAge(prescription.patientBirthDate);
    const patientAge = age ? `${age} años` : 'N/A';
    const formattedDate = new Date(prescription.date).toLocaleDateString('es-CL', { timeZone: 'UTC' });

    autoTable(doc, {
        startY: 50,
        body: [
            [
                { content: `Paciente: ${prescription.patientName}\nRUT: ${prescription.patientRUT}\nEdad: ${patientAge}`, styles: { halign: 'left' } },
                { content: `Fecha: ${formattedDate}\nOftalmólogo: ${prescription.ophthalmologistName}`, styles: { halign: 'right' } }
            ]
        ],
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 1 }
    });
    finalY = (doc as any).lastAutoTable.finalY;

    // --- 4. Refracción Table ---
    // Fix: Safely access prescription.add with a fallback to 0 to prevent runtime errors.
    const addVal = prescription.add || 0;
    const cercaODSph = (prescription.rightEye.sph + addVal).toFixed(2);
    const cercaOISph = (prescription.leftEye.sph + addVal).toFixed(2);

    const refraccionBody: RowInput[] = [
        [{ content: 'Visión de Lejos', colSpan: 4, styles: { fontStyle: 'bold', fillColor: '#f3f4f6' } }],
        ['OD', prescription.rightEye.sph.toFixed(2), prescription.rightEye.cyl.toFixed(2), `${prescription.rightEye.axis}°`],
        ['OI', prescription.leftEye.sph.toFixed(2), prescription.leftEye.cyl.toFixed(2), `${prescription.leftEye.axis}°`],
    ];

    if (addVal > 0) {
        refraccionBody.push(
            [{ content: 'Visión de Cerca (Calculada)', colSpan: 4, styles: { fontStyle: 'bold', fillColor: '#f3f4f6' } }],
            ['OD', cercaODSph, prescription.rightEye.cyl.toFixed(2), `${prescription.rightEye.axis}°`],
            ['OI', cercaOISph, prescription.leftEye.cyl.toFixed(2), `${prescription.leftEye.axis}°`],
        );
    }
    
    autoTable(doc, {
        startY: finalY + 5,
        head: [['Ojo', 'Esfera (SPH)', 'Cilindro (CYL)', 'Eje (AXIS)']],
        body: refraccionBody,
        theme: 'grid',
        headStyles: { fillColor: [0, 167, 157] } // theme color
    });
    finalY = (doc as any).lastAutoTable.finalY;

    // --- 5. Parámetros de Montaje y Análisis ---
    const montajeBody = [
        ['Distancia Pupilar', `Lejos: ${prescription.pdLejos} mm / Cerca: ${prescription.pdCerca} mm`],
        ['Alturas Focales', `OD: ${prescription.alturaOD} mm / OI: ${prescription.alturaOI} mm`],
    ];
    if (prescription.prismaOD || prescription.prismaOI) {
        montajeBody.push(['Prismas', `OD: ${prescription.prismaOD ? `${prescription.prismaOD}Δ Base ${prescription.prismaBaseOD}` : '—'} / OI: ${prescription.prismaOI ? `${prescription.prismaOI}Δ Base ${prescription.prismaBaseOI}` : '—'}`]);
    }
    autoTable(doc, {
        startY: finalY + 5,
        head: [['Parámetros de Montaje']],
        body: montajeBody,
        theme: 'grid',
        headStyles: { fillColor: '#6b7280' },
        columnStyles: { 0: { fontStyle: 'bold' } },
    });
    finalY = (doc as any).lastAutoTable.finalY;
    
    const transpOD = transpose({ sphere: prescription.rightEye.sph, cylinder: prescription.rightEye.cyl, axis: prescription.rightEye.axis });
    const transpOI = transpose({ sphere: prescription.leftEye.sph, cylinder: prescription.leftEye.cyl, axis: prescription.leftEye.axis });
    const eqEsfOD = sphericalEquivalent({ sphere: prescription.rightEye.sph, cylinder: prescription.rightEye.cyl });
    const eqEsfOI = sphericalEquivalent({ sphere: prescription.leftEye.sph, cylinder: prescription.leftEye.cyl });
    const analisisBody = [
        ['Equivalente Esférico', `${eqEsfOD.toFixed(2)} D`, `${eqEsfOI.toFixed(2)} D`],
        ['Transposición', `${transpOD.sphere.toFixed(2)} / ${transpOD.cylinder.toFixed(2)} / ${transpOD.axis}°`, `${transpOI.sphere.toFixed(2)} / ${transpOI.cylinder.toFixed(2)} / ${transpOI.axis}°`],
    ];
    autoTable(doc, {
        startY: finalY + 5,
        head: [['Análisis Óptico Adicional', 'Ojo Derecho', 'Ojo Izquierdo']],
        body: analisisBody,
        theme: 'grid',
        headStyles: { fillColor: '#6b7280' },
        columnStyles: { 0: { fontStyle: 'bold' } },
    });
    finalY = (doc as any).lastAutoTable.finalY;

    // --- 6. Productos Seleccionados ---
    const frame = prescription.selectedLenses?.find(item => item.type === 'Armazones');
    const lenses = prescription.selectedLenses?.filter(item => item.type === 'Lentes');
    
    if (frame || (lenses && lenses.length > 0)) {
        const productRows: RowInput[] = [];
        if (frame) {
            productRows.push(['Armazón', frame.name, `SKU: ${frame.sku}`]);
        }
        if (lenses) {
            lenses.forEach(lens => {
                const details = [
                    lens.stockLensDetails?.material,
                    lens.stockLensDetails?.foco,
                    ...(lens.stockLensDetails?.tratamientos || [])
                ].filter(Boolean).join(' | ');
                productRows.push(['Lente', lens.name, details || 'N/A']);
            });
        }
        autoTable(doc, {
            startY: finalY + 5,
            head: [['Tipo', 'Producto Seleccionado', 'Detalles y Tratamientos']],
            body: productRows,
            theme: 'striped',
            headStyles: { fillColor: [37, 99, 235] }, // blue-600
        });
        finalY = (doc as any).lastAutoTable.finalY;
    }

    // --- 7. Observations ---
    if (prescription.observations) {
        doc.setFontSize(12).setFont('helvetica', 'bold').text('Observaciones y/o Instrucciones para Taller', 15, finalY + 10);
        doc.setFontSize(10).setFont('helvetica', 'normal');
        const splitText = doc.splitTextToSize(prescription.observations, 180);
        doc.text(splitText, 15, finalY + 16);
        finalY += 10 + (splitText.length * 5); // Approximate height
    }
    
    // --- 8. Signature & Footer ---
    const signatureY = Math.max(finalY + 20, 250);
    doc.line(140, signatureY, 195, signatureY);
    doc.text("Firma del Profesional", 145, signatureY + 8);

    const footerY = 280;
    doc.setLineWidth(0.3);
    doc.line(15, footerY, 195, footerY);
    doc.setFontSize(9);
    doc.setTextColor(150);
    const footerText = branch 
        ? `${branch.name} - ${branch.address} - ${branch.phone}`
        : 'Bono Ópticas - Sistema de Gestión';
    doc.text(footerText, 105, footerY + 5, { align: 'center' });


    // --- 9. Save PDF ---
    const sanitizedRUT = prescription.patientRUT.replace(/[^0-9kK]/g, '');
    doc.save(`Ficha_Trabajo_${prescription.patientName.replace(/ /g, '_')}_${sanitizedRUT}.pdf`);
};