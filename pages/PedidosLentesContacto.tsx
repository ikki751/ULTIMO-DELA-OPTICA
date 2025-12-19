import React from 'react';
import { LensOrder, Branch } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateToString } from '../utils/formatter';

const loadImageAsBase64 = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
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

interface PedidosLentesContactoProps {
    orders: LensOrder[];
    onStatusChange: (orderId: string, newStatus: LensOrder['status']) => void;
    themeColor: string;
    branch: Branch | undefined;
    logoUrl: string | null;
}

const PedidosLentesContacto: React.FC<PedidosLentesContactoProps> = ({ orders, onStatusChange, themeColor, branch, logoUrl }) => {

    const generatePdf = async () => {
        const doc = new jsPDF();

        if (logoUrl) {
            try {
                const base64Image = await loadImageAsBase64(logoUrl);
                const imgProps = doc.getImageProperties(base64Image);
                const imgWidth = 40;
                const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
                doc.addImage(base64Image, 'PNG', 15, 12, imgWidth, imgHeight);
            } catch (error) {
                console.error("Failed to load logo for PDF", error);
                doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
            }
        } else {
             doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
        }

        if (branch) {
            doc.setFontSize(9).setFont('helvetica', 'normal').setTextColor(100);
            doc.text(branch.name, 195, 15, { align: 'right' });
            doc.text(`Fecha: ${formatDateToString(new Date())}`, 195, 19, { align: 'right' });
        }

        doc.setFontSize(18).setFont('helvetica', 'bold').setTextColor(40);
        doc.text('Reporte de Pedidos de Lentes de Contacto', 105, 35, { align: 'center' });
        
        const tableColumn = ["Fecha", "Cliente", "Producto", "Detalles", "Proveedor", "Receta", "Estado"];
        const tableRows = orders.map(order => [
            order.orderDate,
            order.customerName,
            order.productName,
            order.productDetails,
            order.supplierName,
            order.prescriptionSummary,
            order.status
        ]);

        autoTable(doc, {
            startY: 45,
            head: [tableColumn],
            body: tableRows,
            theme: 'grid',
            headStyles: { fillColor: themeColor }
        });

        doc.save(`pedidos_lentes_contacto_${formatDateToString(new Date())}.pdf`);
    };

    return (
        <Card title="Pedidos de Lentes de Contacto (Sin Stock)" actions={<Button onClick={generatePdf} themeColor={themeColor}><i className="fa-solid fa-file-pdf mr-2"></i>Generar PDF</Button>}>
            <div className="overflow-x-auto">
                <table className="w-full text-base text-left text-gray-600">
                    <thead className="text-base text-gray-700 uppercase bg-gray-50">
                        <tr>
                            <th scope="col" className="px-6 py-3">Fecha</th>
                            <th scope="col" className="px-6 py-3">Cliente</th>
                            <th scope="col" className="px-6 py-3">Producto</th>
                            <th scope="col" className="px-6 py-3">Detalles</th>
                            <th scope="col" className="px-6 py-3">Proveedor</th>
                            <th scope="col" className="px-6 py-3">Receta</th>
                            <th scope="col" className="px-6 py-3">Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map((order) => (
                            <tr key={order.id} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-6 py-4">{order.orderDate}</td>
                                <td className="px-6 py-4 font-medium">{order.customerName}</td>
                                <td className="px-6 py-4">{order.productName}</td>
                                <td className="px-6 py-4 text-sm">{order.productDetails}</td>
                                <td className="px-6 py-4 font-semibold">{order.supplierName}</td>
                                <td className="px-6 py-4 text-sm font-mono">{order.prescriptionSummary}</td>
                                <td className="px-6 py-4">
                                    <select
                                        value={order.status}
                                        onChange={(e) => onStatusChange(order.id, e.target.value as LensOrder['status'])}
                                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm transition bg-white hover:bg-gray-50 text-gray-900 px-2 py-1"
                                    >
                                        <option value="Pendiente">Pendiente</option>
                                        <option value="Pedido">Pedido</option>
                                        <option value="Recibido">Recibido</option>
                                    </select>
                                </td>
                            </tr>
                        ))}
                        {orders.length === 0 && (
                            <tr>
                                <td colSpan={7} className="text-center py-10 text-gray-500">No hay pedidos de lentes de contacto pendientes.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );
};

export default PedidosLentesContacto;