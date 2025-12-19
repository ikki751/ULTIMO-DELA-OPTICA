
import React from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';
import { printHtml } from '../../utils/print';
import { formatDateToString } from '../../utils/formatter';

export interface ExpiringItem {
    id: string;
    name: string;
    sku: string;
    expirationDate: string;
    daysRemaining: number;
    stock: number;
}

interface ExpiringItemsModalProps {
    isOpen: boolean;
    onClose: () => void;
    items: ExpiringItem[];
    themeColor: string;
}

const ExpiringItemsModal: React.FC<ExpiringItemsModalProps> = ({ isOpen, onClose, items, themeColor }) => {

    const handlePrint = () => {
        const title = "Items Cercanos a la Caducidad";
        const headers = ['Producto', 'SKU', 'Fecha Vencimiento', 'Días Restantes', 'Stock'];
        const rows = items.map(item => [
            item.name,
            item.sku,
            item.expirationDate,
            item.daysRemaining < 0 ? 'VENCIDO' : `${item.daysRemaining} días`,
            item.stock
        ]);

         const html = `
            <html>
            <head>
                <title>${title}</title>
                <style>
                    body { font-family: sans-serif; font-size: 12px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                    h1 { font-size: 18px; margin-bottom: 5px; }
                    .date { font-size: 10px; color: #666; margin-bottom: 15px; }
                    .expired { color: red; font-weight: bold; }
                </style>
            </head>
            <body>
                <h1>${title}</h1>
                <div class="date">Fecha de impresión: ${new Date().toLocaleString('es-CL')}</div>
                <table>
                    <thead>
                        <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
                    </thead>
                    <tbody>
                        ${rows.map(row => `<tr>${row.map((cell, i) => i === 3 && String(cell) === 'VENCIDO' ? `<td class="expired">${cell}</td>` : `<td>${cell}</td>`).join('')}</tr>`).join('')}
                    </tbody>
                </table>
            </body>
            </html>
        `;
        printHtml(html);
    };

    const handleGeneratePDF = () => {
        const title = "Items Cercanos a la Caducidad";
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text(title, 14, 15);
        doc.setFontSize(10);
        doc.text(`Fecha: ${new Date().toLocaleDateString('es-CL')}`, 14, 22);

        const columns = [
            { header: 'Producto', dataKey: 'name' },
            { header: 'SKU', dataKey: 'sku' },
            { header: 'Vencimiento', dataKey: 'date' },
            { header: 'Días Restantes', dataKey: 'days' },
            { header: 'Stock', dataKey: 'stock' },
        ];

        const body = items.map(item => ({
            name: item.name,
            sku: item.sku,
            date: item.expirationDate,
            days: item.daysRemaining < 0 ? 'VENCIDO' : `${item.daysRemaining} días`,
            stock: item.stock
        }));

        autoTable(doc, {
            columns: columns,
            body: body,
            startY: 25,
            headStyles: { fillColor: themeColor },
            didParseCell: function (data) {
                if (data.column.dataKey === 'days' && data.cell.raw === 'VENCIDO') {
                    data.cell.styles.textColor = [220, 38, 38]; // Red
                    data.cell.styles.fontStyle = 'bold';
                }
            }
        });

        doc.save(`reporte_vencimientos_${formatDateToString(new Date())}.pdf`);
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Items Cercanos a la Caducidad"
            icon={<i className="fa-solid fa-clock text-red-600"></i>}
            iconBgClass="bg-red-100"
            footer={
                <Button onClick={onClose} themeColor={themeColor}>Cerrar</Button>
            }
        >
            <div className="flex justify-end gap-2 mb-4">
                <Button variant="secondary" onClick={handlePrint} size="sm">
                    <i className="fa-solid fa-print mr-2"></i>Imprimir
                </Button>
                <Button variant="secondary" onClick={handleGeneratePDF} size="sm">
                    <i className="fa-solid fa-file-pdf mr-2"></i>Generar PDF
                </Button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
                {items.length === 0 ? (
                    <p className="text-center text-gray-500 py-4">No hay items próximos a vencer en los siguientes 90 días.</p>
                ) : (
                    <table className="w-full text-sm text-left text-gray-600">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 sticky top-0">
                            <tr>
                                <th className="px-4 py-2">Producto</th>
                                <th className="px-4 py-2 text-center">Fecha Vencimiento</th>
                                <th className="px-4 py-2 text-center">Días Restantes</th>
                                <th className="px-4 py-2 text-center">Stock</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item) => {
                                let badgeClass = '';
                                let dateColorClass = '';

                                // Logic for colors:
                                // < 0: Expired (Black/Gray)
                                // <= 30 days (1 month): Red
                                // <= 60 days (2 months): Orange
                                // <= 90 days (3 months): Yellow

                                if (item.daysRemaining < 0) {
                                    badgeClass = 'bg-gray-800 text-white';
                                    dateColorClass = 'text-gray-800 font-bold';
                                } else if (item.daysRemaining <= 30) {
                                    badgeClass = 'bg-red-500 text-white';
                                    dateColorClass = 'text-red-600 font-bold';
                                } else if (item.daysRemaining <= 60) {
                                    badgeClass = 'bg-orange-500 text-white';
                                    dateColorClass = 'text-orange-600 font-bold';
                                } else {
                                    badgeClass = 'bg-yellow-400 text-gray-900';
                                    dateColorClass = 'text-yellow-600 font-bold';
                                }

                                return (
                                    <tr key={item.id} className="bg-white border-b hover:bg-gray-50">
                                        <td className="px-4 py-2">
                                            <div className="font-bold text-gray-800">{item.name}</div>
                                            <div className="text-xs font-mono text-gray-400">{item.sku}</div>
                                        </td>
                                        <td className={`px-4 py-2 text-center ${dateColorClass}`}>
                                            {item.expirationDate}
                                        </td>
                                        <td className="px-4 py-2 text-center">
                                            <span className={`px-2 py-1 rounded-full font-bold text-xs ${badgeClass}`}>
                                                {item.daysRemaining < 0 ? 'VENCIDO' : `${item.daysRemaining} días`}
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 text-center font-semibold">{item.stock}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>
        </Modal>
    );
};

export default ExpiringItemsModal;
