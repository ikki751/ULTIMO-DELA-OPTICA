
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { LensOrder, Branch, StockLensDetails, Supplier } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateToString, formatCurrency } from '../utils/formatter';
import Modal from '../components/ui/Modal';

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

// --- Mock Pricing Logic for Demonstration ---
const getEstimatedCost = (supplierName: string, productDetails: string): number => {
    // Generate a stable 'random' base price from the product details string
    let hash = 0;
    for (let i = 0; i < productDetails.length; i++) {
        hash = productDetails.charCodeAt(i) + ((hash << 5) - hash);
    }
    // Base range between 15.000 and 45.000
    const basePrice = (Math.abs(hash) % 30000) + 15000;

    // Supplier multipliers to simulate market differences
    let multiplier = 1.0;
    const nameLower = supplierName.toLowerCase();
    
    if (nameLower.includes('rodenstock')) multiplier = 1.45;
    else if (nameLower.includes('zeiss')) multiplier = 1.60;
    else if (nameLower.includes('hoya')) multiplier = 1.50;
    else if (nameLower.includes('importadora')) multiplier = 0.85; // Cheaper
    else if (nameLower.includes('mercavisión')) multiplier = 1.0; // Standard
    else multiplier = 1.1; // Default slightly higher

    // Return rounded to nearest 100
    return Math.round((basePrice * multiplier) / 100) * 100;
};

interface SupplierSelectorProps {
    orderId: string;
    currentSupplierName: string;
    productDetails: string;
    suppliers: Supplier[];
    onSelect: (orderId: string, supplierName: string) => void;
    themeColor: string;
}

const SupplierSelector: React.FC<SupplierSelectorProps> = ({ orderId, currentSupplierName, productDetails, suppliers, onSelect, themeColor }) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Calculate prices for all suppliers for this specific item
    const supplierOptions = useMemo(() => {
        const options = suppliers.map(s => ({
            ...s,
            estimatedCost: getEstimatedCost(s.name, productDetails)
        }));
        
        // Determine the lowest price
        const minPrice = Math.min(...options.map(o => o.estimatedCost));
        
        return options.map(o => ({
            ...o,
            isBestPrice: o.estimatedCost === minPrice
        })).sort((a, b) => a.estimatedCost - b.estimatedCost); // Sort by price ascending
    }, [suppliers, productDetails]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleSelect = (name: string) => {
        onSelect(orderId, name);
        setIsOpen(false);
    };

    return (
        <div className="relative" ref={containerRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center justify-between w-full min-w-[180px] px-3 py-2 text-sm bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-1 transition-colors text-left"
                style={isOpen ? { borderColor: themeColor, '--tw-ring-color': themeColor } as any : {}}
            >
                <span className="font-medium text-gray-700 truncate mr-2">{currentSupplierName}</span>
                <i className={`fa-solid fa-chevron-down text-xs text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}></i>
            </button>

            {isOpen && (
                <div className="absolute z-50 w-72 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden animate-fade-in-down left-0 sm:right-0 sm:left-auto">
                    <div className="bg-gray-50 px-3 py-2 border-b border-gray-200 text-xs font-bold text-gray-500 uppercase tracking-wide flex justify-between">
                        <span>Proveedor</span>
                        <span>Costo Estimado</span>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                        {supplierOptions.map((s) => (
                            <button
                                key={s.id}
                                onClick={() => handleSelect(s.name)}
                                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm transition-colors border-b last:border-0 border-gray-100 ${
                                    currentSupplierName === s.name ? 'bg-blue-50' : 'hover:bg-gray-50'
                                }`}
                            >
                                <div className="flex flex-col items-start">
                                    <span className={`font-medium ${currentSupplierName === s.name ? 'text-blue-700' : 'text-gray-700'}`}>
                                        {s.name}
                                    </span>
                                    {s.isBestPrice && (
                                        <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full font-bold mt-0.5 shadow-sm">
                                            <i className="fa-solid fa-tag mr-1"></i>Mejor Precio
                                        </span>
                                    )}
                                </div>
                                <div className="text-right">
                                    <span className={`font-mono font-semibold ${s.isBestPrice ? 'text-green-600' : 'text-gray-600'}`}>
                                        {formatCurrency(s.estimatedCost)}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

interface PedidosCristalesProps {
    orders: LensOrder[];
    onStatusChange: (orderId: string, newStatus: LensOrder['status']) => void;
    themeColor: string;
    branch: Branch | undefined;
    logoUrl: string | null;
    suppliers: Supplier[];
    onSupplierChange: (orderId: string, newSupplierName: string) => void;
}

const PedidosCristales: React.FC<PedidosCristalesProps> = ({ orders, onStatusChange, themeColor, branch, logoUrl, suppliers, onSupplierChange }) => {
    const [selectedSupplierForList, setSelectedSupplierForList] = useState<string | null>(null);

    const crystalSuppliers = suppliers.filter(s => s.type === 'Cristales');
    
    // Identify pending orders and group unique suppliers
    const pendingOrders = useMemo(() => orders.filter(o => o.status === 'Pendiente'), [orders]);
    
    const uniqueActiveSuppliers = useMemo(() => {
        const names = new Set(pendingOrders.map(o => o.supplierName));
        return Array.from(names).sort();
    }, [pendingOrders]);

    // Data for the modal
    const supplierOrdersList = useMemo(() => {
        if (!selectedSupplierForList) return [];
        return pendingOrders.filter(o => o.supplierName === selectedSupplierForList);
    }, [pendingOrders, selectedSupplierForList]);

    const generatePdfForSupplier = async (supplierName: string, orderList: LensOrder[]) => {
        const doc = new jsPDF();
        let finalY = 15;

        // --- PDF Header ---
        if (logoUrl) {
            try {
                const base64Image = await loadImageAsBase64(logoUrl);
                const imgProps = doc.getImageProperties(base64Image);
                const imgWidth = 30;
                const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
                doc.addImage(base64Image, 'PNG', 15, 10, imgWidth, imgHeight);
            } catch (e) {
                doc.setFontSize(14).setFont('helvetica', 'bold').text(branch?.name || 'Bono Ópticas', 15, finalY);
            }
        } else {
            doc.setFontSize(14).setFont('helvetica', 'bold').text(branch?.name || 'Bono Ópticas', 15, finalY);
        }
        
        doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(100);
        doc.text(`Emisor: ${branch?.name || 'Óptica'}`, 15, 40);
        doc.text(`Fecha: ${formatDateToString(new Date())}`, 15, 45);

        doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(0);
        doc.text(`Proveedor: ${supplierName}`, 195, 40, { align: 'right' });
        
        doc.setFontSize(18).setFont('helvetica', 'bold').setTextColor(themeColor);
        doc.text('ORDEN DE COMPRA DE CRISTALES', 105, 25, { align: 'center' });
        
        finalY = 55;

        // --- PDF Body (Table) ---
        const tableRows: any[] = [];

        orderList.forEach(order => {
            // Add a header row for each order
            tableRows.push([
                { content: `Ref: Orden #${order.saleId}`, colSpan: 2, styles: { fillColor: '#e5e7eb', textColor: '#000', fontStyle: 'bold' } }
            ]);

            // Parse data from order object
            let details: Partial<StockLensDetails> = {};
            try {
                details = JSON.parse(order.productDetails);
            } catch (e) {
                const parts = order.productDetails.split('|').map(p => p.trim());
                if (parts.length >= 2) {
                    details.foco = parts[0];
                    details.material = parts[1];
                    details.tratamientos = parts.length > 2 ? parts[2].split(',').map(t => t.trim()) : [];
                }
            }

            const prescriptionParts = order.prescriptionSummary.split('|').map(p => p.trim());
            const visionLejosOD = prescriptionParts.find(p => p.startsWith('OD:')) || 'OD: N/A';
            const visionLejosOI = prescriptionParts.find(p => p.startsWith('OI:')) || 'OI: N/A';
            const adicion = prescriptionParts.find(p => p.startsWith('ADD:')) || '';

            // Construct left column content
            const leftCol = [
                `Producto: ${order.productName}`,
                `Foco: ${details.foco || 'N/A'}`,
                `Material: ${details.material || 'N/A'}`,
                `Índice: ${details.indiceRefraccion || 'N/A'}`,
                `Tratamiento: ${Array.isArray(details.tratamientos) ? details.tratamientos.join(', ') : 'N/A'}`,
                details.diametro ? `Diámetro: ${details.diametro}` : '',
            ].filter(Boolean).join('\n');
            
            // Construct right column content
            const rightCol = [
                'Receta:',
                `  ${visionLejosOD}`,
                `  ${visionLejosOI}`,
                adicion ? `  ${adicion}` : ''
            ].filter(Boolean).join('\n');
            
            tableRows.push([ leftCol, rightCol ]);
        });

        autoTable(doc, {
            startY: finalY,
            head: [['Especificaciones del Producto', 'Datos de Receta']],
            body: tableRows,
            theme: 'grid',
            headStyles: { fillColor: themeColor, textColor: '#FFF' },
            styles: { fontSize: 9, cellPadding: 3 },
            didParseCell: function (data: any) {
                if (data.cell.raw && (data.cell.raw as any).colSpan) {
                        data.cell.styles.halign = 'left';
                }
            }
        });
        
        doc.save(`Orden_Compra_${supplierName.replace(/\s+/g, '_')}_${formatDateToString(new Date())}.pdf`);
    };

    const handleSendEmail = (supplierName: string, orderList: LensOrder[]) => {
        const supplier = suppliers.find(s => s.name === supplierName);
        const email = supplier?.email;

        if (!email) {
            alert(`No se encontró un correo electrónico registrado para el proveedor ${supplierName}.`);
            return;
        }

        const subject = encodeURIComponent(`Orden de Compra de Cristales - ${branch?.name || 'Bono Ópticas'}`);
        
        let body = `Estimados ${supplierName},\n\nAdjunto detalle de pedido de cristales para laboratorio:\n\n`;
        
        orderList.forEach((order, index) => {
            body += `--------------------------------------------------\n`;
            body += `PEDIDO #${index + 1} - Ref: #${order.saleId}\n`;
            body += `Producto: ${order.productName}\n`;
            body += `Detalle: ${order.productDetails.replace(/["{}]/g, '').replace(/,/g, ', ')}\n`;
            body += `Receta: ${order.prescriptionSummary}\n`;
        });
        
        body += `\n--------------------------------------------------\n`;
        body += `\nFavor confirmar recepción y plazos de entrega.\n\nAtte,\n${branch?.name || 'Bono Ópticas'}`;

        const mailtoLink = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(body)}`;
        window.open(mailtoLink, '_blank');
    };

    return (
        <>
            <div className="mb-6 space-y-4">
                {uniqueActiveSuppliers.length > 0 && (
                    <div className="bg-white p-4 rounded-xl border border-blue-100 shadow-sm animate-fade-in">
                        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-2">
                            <i className="fa-solid fa-industry"></i>
                            Generar Órdenes por Proveedor
                        </h3>
                        <div className="flex flex-wrap gap-3">
                            {uniqueActiveSuppliers.map(supplierName => (
                                <button
                                    key={supplierName}
                                    onClick={() => setSelectedSupplierForList(supplierName)}
                                    className="flex items-center gap-2 px-4 py-2 bg-white border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:text-blue-600 transition-all font-medium text-gray-700 shadow-sm"
                                >
                                    <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                    Imprimir Lista {supplierName}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            <Card title="Pedidos de Cristales (Pendientes y Comparativa)">
                <div className="overflow-x-auto min-h-[400px]">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Fecha</th>
                                <th scope="col" className="px-6 py-3">Cliente</th>
                                <th scope="col" className="px-6 py-3">Producto</th>
                                <th scope="col" className="px-6 py-3" style={{ minWidth: '220px' }}>Proveedor / Comparativa</th>
                                <th scope="col" className="px-6 py-3">Receta</th>
                                <th scope="col" className="px-6 py-3">Estado</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map((order) => {
                                 let detailsText = order.productDetails;
                                 try {
                                    const detailsObj = JSON.parse(order.productDetails) as StockLensDetails;
                                    detailsText = [detailsObj.foco, detailsObj.material, ...(detailsObj.tratamientos || [])].filter(Boolean).join(' | ');
                                 } catch(e) { /* Fallback to raw text for old data */ }

                                return(
                                    <tr key={order.id} className="bg-white border-b hover:bg-gray-50 align-top">
                                        <td className="px-6 py-4 whitespace-nowrap">{order.orderDate}</td>
                                        <td className="px-6 py-4 font-medium">{order.customerName}</td>
                                        <td className="px-6 py-4" title={detailsText}>
                                            <p className="font-semibold text-gray-800">{order.productName}</p>
                                            <p className="text-xs text-gray-500 mt-1 max-w-xs">{detailsText}</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            {order.status === 'Pendiente' ? (
                                                <SupplierSelector 
                                                    orderId={order.id}
                                                    currentSupplierName={order.supplierName}
                                                    productDetails={detailsText} // Using detail text to generate consistent random price
                                                    suppliers={crystalSuppliers}
                                                    onSelect={onSupplierChange}
                                                    themeColor={themeColor}
                                                />
                                            ) : (
                                                <span className="font-semibold text-gray-700">{order.supplierName}</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-sm font-mono whitespace-pre-wrap">{order.prescriptionSummary.replace(/ \| /g, '\n')}</td>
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
                                );
                            })}
                            {orders.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="text-center py-10 text-gray-500">No hay pedidos de cristales pendientes.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Modal
                isOpen={!!selectedSupplierForList}
                onClose={() => setSelectedSupplierForList(null)}
                title={`Generar Pedido: ${selectedSupplierForList}`}
                icon={<i className="fa-solid fa-file-invoice text-blue-600"></i>}
                footer={
                    <div className="flex justify-between w-full">
                        <Button variant="secondary" onClick={() => setSelectedSupplierForList(null)}>Cerrar</Button>
                        <div className="flex gap-2">
                            <Button 
                                onClick={() => selectedSupplierForList && handleSendEmail(selectedSupplierForList, supplierOrdersList)}
                                className="bg-blue-600 text-white hover:bg-blue-700"
                            >
                                <i className="fa-solid fa-envelope mr-2"></i>Enviar al proveedor
                            </Button>
                            <Button 
                                onClick={() => selectedSupplierForList && generatePdfForSupplier(selectedSupplierForList, supplierOrdersList)} 
                                themeColor={themeColor}
                            >
                                <i className="fa-solid fa-print mr-2"></i>Imprimir Lista
                            </Button>
                        </div>
                    </div>
                }
            >
                <div className="max-h-[60vh] overflow-y-auto">
                    <p className="text-sm text-gray-600 mb-4 bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <i className="fa-solid fa-info-circle mr-2 text-blue-500"></i>
                        A continuación se listan los <strong>{supplierOrdersList.length}</strong> pedidos pendientes asignados a <strong>{selectedSupplierForList}</strong>.
                    </p>
                    <table className="w-full text-sm text-left text-gray-600">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-100 sticky top-0">
                            <tr>
                                <th className="px-4 py-2">Referencia</th>
                                <th className="px-4 py-2">Producto</th>
                                <th className="px-4 py-2">Detalle Técnico</th>
                                <th className="px-4 py-2">Receta</th>
                            </tr>
                        </thead>
                        <tbody>
                            {supplierOrdersList.map((order, idx) => (
                                <tr key={order.id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3 font-medium">
                                        #{order.saleId}
                                    </td>
                                    <td className="px-4 py-3">{order.productName}</td>
                                    <td className="px-4 py-3 text-xs">
                                        {(() => {
                                            try {
                                                const d = JSON.parse(order.productDetails);
                                                return [d.foco, d.material, d.indiceRefraccion, ...(d.tratamientos || [])].join(', ');
                                            } catch { return order.productDetails; }
                                        })()}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-xs">{order.prescriptionSummary}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Modal>
        </>
    );
};

export default PedidosCristales;
