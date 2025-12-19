
import React from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';
import { printHtml } from '../../utils/print';
import { formatDateToString } from '../../utils/formatter';

export interface LowStockItem {
    id: string;
    name: string;
    characteristics: string;
    sku?: string;
    stock: number;
    criticalStock: number;
    sph?: string;
    cyl?: string;
    add?: string;
}

interface LowStockModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    items: LowStockItem[];
    type: 'general' | 'crystal' | 'contact';
    themeColor: string;
}

const LowStockModal: React.FC<LowStockModalProps> = ({ isOpen, onClose, title, items, type, themeColor }) => {

    const handlePrint = () => {
        const headers = type === 'general' 
            ? ['Producto', 'Características', 'SKU', 'Stock Crítico', 'Stock Actual']
            : ['Producto', 'Características', 'SKU', 'ESF', 'CIL', 'ADD', 'Stock Crítico', 'Stock Actual'];

        const rows = items.map(item => {
            const base = [
                item.name,
                item.characteristics,
                item.sku || '-',
            ];
            const extra = type !== 'general' ? [
                item.sph || '',
                item.cyl || '',
                (item.add && item.add !== '0' && item.add !== '0.00') ? item.add : '-'
            ] : [];
            const stock = [
                item.criticalStock,
                item.stock
            ];
            return [...base, ...extra, ...stock];
        });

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
                        ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
                    </tbody>
                </table>
            </body>
            </html>
        `;
        printHtml(html);
    };

    const handleGeneratePDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text(title, 14, 15);
        doc.setFontSize(10);
        doc.text(`Fecha: ${new Date().toLocaleDateString('es-CL')}`, 14, 22);

        let columns = [
            { header: 'Producto', dataKey: 'name' },
            { header: 'Características', dataKey: 'characteristics' },
            { header: 'SKU', dataKey: 'sku' },
        ];

        if (type !== 'general') {
            columns.push(
                { header: 'ESF', dataKey: 'sph' },
                { header: 'CIL', dataKey: 'cyl' },
                { header: 'ADD', dataKey: 'add' }
            );
        }
        
        columns.push(
            { header: 'Critico', dataKey: 'critical' },
            { header: 'Actual', dataKey: 'stock' }
        );

        const body = items.map(item => ({
            name: item.name,
            characteristics: item.characteristics,
            sku: item.sku || '-',
            sph: item.sph || '',
            cyl: item.cyl || '',
            add: (item.add && item.add !== '0' && item.add !== '0.00') ? item.add : '-',
            critical: item.criticalStock,
            stock: item.stock
        }));

        autoTable(doc, {
            columns: columns,
            body: body,
            startY: 25,
            headStyles: { fillColor: themeColor },
        });

        doc.save(`reporte_bajo_stock_${formatDateToString(new Date())}.pdf`);
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={title}
            icon={<i className="fa-solid fa-triangle-exclamation text-orange-600"></i>}
            iconBgClass="bg-orange-100"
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
                    <p className="text-center text-gray-500 py-4">No hay items con bajo stock en esta categoría.</p>
                ) : (
                    <table className="w-full text-sm text-left text-gray-600">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 sticky top-0">
                            <tr>
                                <th className="px-4 py-2">Producto / Características</th>
                                {type !== 'general' && (
                                    <>
                                        <th className="px-4 py-2 text-center">ESF</th>
                                        <th className="px-4 py-2 text-center">CIL</th>
                                        <th className="px-4 py-2 text-center">ADD</th>
                                    </>
                                )}
                                <th className="px-4 py-2 text-center">Stock Crítico</th>
                                <th className="px-4 py-2 text-center">Stock Actual</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, idx) => (
                                <tr key={`${item.id}-${idx}`} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-4 py-2">
                                        <div className="font-bold text-gray-800">{item.name}</div>
                                        <div className="text-xs text-gray-500">{item.characteristics}</div>
                                        {item.sku && <div className="text-xs font-mono text-gray-400">{item.sku}</div>}
                                    </td>
                                    {type !== 'general' && (
                                        <>
                                            <td className="px-4 py-2 text-center font-mono">{item.sph}</td>
                                            <td className="px-4 py-2 text-center font-mono">{item.cyl}</td>
                                            <td className="px-4 py-2 text-center font-mono">{item.add !== '0' && item.add !== '0.00' ? item.add : '-'}</td>
                                        </>
                                    )}
                                    <td className="px-4 py-2 text-center">{item.criticalStock}</td>
                                    <td className="px-4 py-2 text-center">
                                        <span className={`px-2 py-1 rounded-full font-bold text-white ${item.stock === 0 ? 'bg-red-500' : 'bg-orange-400'}`}>
                                            {item.stock}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </Modal>
    );
};

export default LowStockModal;
