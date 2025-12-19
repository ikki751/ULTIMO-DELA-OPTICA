import React, { useState, useMemo, useEffect } from 'react';
import { InventoryProduct, ShrinkageRecord, Supplier, PurchaseInvoice } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { printHtml } from '../utils/print';
import Modal from '../components/ui/Modal';
import QrScanner from '../components/ui/QrScanner';
import { formatCurrency } from '../utils/formatter';

interface ShrinkageProps {
    shrinkageRecords: ShrinkageRecord[];
    onAddShrinkage: (record: Omit<ShrinkageRecord, 'id' | 'date' | 'userName' | 'branchId' | 'tenantId'>) => void;
    inventory: InventoryProduct[];
    suppliers: Supplier[];
    purchaseInvoices: PurchaseInvoice[];
    themeColor: string;
}

const Shrinkage: React.FC<ShrinkageProps> = ({ shrinkageRecords, onAddShrinkage, inventory, suppliers, purchaseInvoices, themeColor }) => {
    // Registration State
    const [searchInput, setSearchInput] = useState('');
    const [foundProduct, setFoundProduct] = useState<InventoryProduct | null>(null);
    const [foundInvoice, setFoundInvoice] = useState<PurchaseInvoice | null>(null);
    const [quantity, setQuantity] = useState(1);
    const [reason, setReason] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    // New states for extended functionality
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);
    const [matchingInvoices, setMatchingInvoices] = useState<PurchaseInvoice[]>([]);
    const [isInvoiceSelectionModalOpen, setIsInvoiceSelectionModalOpen] = useState(false);

    // History State
    const [selectedSupplier, setSelectedSupplier] = useState<string | null>(null);
    
    const handleSearchProduct = (searchTerm?: string) => {
        const query = (searchTerm || searchInput).toLowerCase().trim();

        setIsLoading(true);
        setError(null);
        setFoundProduct(null);
        setFoundInvoice(null);
        setMatchingInvoices([]);
        setQuantity(1);
        setReason('');

        if (!query) {
            setError("Por favor, ingrese un término de búsqueda.");
            setIsLoading(false);
            return;
        }

        const product = inventory.find(p => 
            p.sku.toLowerCase() === query || 
            p.name.toLowerCase().includes(query)
        );
        
        if (!product) {
            setError(`No se encontró ningún producto con el término: "${searchTerm || searchInput}".`);
            setIsLoading(false);
            return;
        }

        if (product.stock <= 0) {
            setError(`El producto "${product.name}" no tiene stock disponible para dar de baja.`);
            setIsLoading(false);
            return;
        }

        setFoundProduct(product);

        const productInvoices = purchaseInvoices
            .filter(inv => inv.items.some(item => item.sku.toLowerCase() === product.sku.toLowerCase()))
            .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());

        if (productInvoices.length === 1) {
            setFoundInvoice(productInvoices[0]);
        } else if (productInvoices.length > 1) {
            setMatchingInvoices(productInvoices);
            setIsInvoiceSelectionModalOpen(true);
        }
        // If length is 0, foundInvoice remains null

        setIsLoading(false);
    };
    
    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        setSearchInput(decodedText);
        handleSearchProduct(decodedText);
        setIsScannerOpen(false);
    };
    
    const handleSelectInvoice = (invoice: PurchaseInvoice) => {
        setFoundInvoice(invoice);
        setIsInvoiceSelectionModalOpen(false);
    };

    const handleRegisterShrinkage = () => {
        if (!foundProduct || quantity <= 0 || !reason.trim()) {
            alert('Asegúrese de haber encontrado un producto y de haber ingresado una cantidad y una razón válidas.');
            return;
        }
        
        if (matchingInvoices.length > 1 && !foundInvoice) {
            alert("Por favor, seleccione una factura de origen antes de registrar la merma.");
            setIsInvoiceSelectionModalOpen(true); // Re-open the modal
            return;
        }

        const supplier = suppliers.find(s => s.name === foundProduct.supplier);
        if (!supplier) {
            alert('Error: No se pudo encontrar el proveedor asociado a este producto.');
            return;
        }

        const shrinkageData = {
            productId: foundProduct.id,
            productName: foundProduct.name,
            sku: foundProduct.sku,
            quantity,
            reason,
            supplierName: supplier.name,
            invoiceNumber: foundInvoice?.invoiceNumber || 'N/A',
        };

        onAddShrinkage(shrinkageData);

        // Reset form
        setSearchInput('');
        setFoundProduct(null);
        setFoundInvoice(null);
        setMatchingInvoices([]);
        setQuantity(1);
        setReason('');
        setError(null);
    };

    const suppliersWithShrinkage = useMemo(() => {
        const supplierNames = new Set(shrinkageRecords.map(r => r.supplierName));
        return Array.from(supplierNames).sort();
    }, [shrinkageRecords]);

    const filteredRecords = useMemo(() => {
        if (!selectedSupplier) return shrinkageRecords;
        return shrinkageRecords.filter(record => record.supplierName === selectedSupplier);
    }, [shrinkageRecords, selectedSupplier]);
    
    const handleCopyToClipboard = () => {
        const header = "Fecha\tProducto\tSKU\tCantidad\tRazón\tFactura\n";
        const rows = filteredRecords.map(r => 
            `${r.date}\t${r.productName}\t${r.sku}\t${r.quantity}\t${r.reason}\t${r.invoiceNumber}`
        ).join('\n');
        
        const textToCopy = header + rows;
        navigator.clipboard.writeText(textToCopy)
            .then(() => alert('Lista copiada al portapapeles.'))
            .catch(err => alert('Error al copiar: ' + err));
    };

    const handlePrint = () => {
        const supplierTitle = selectedSupplier ? ` - Proveedor: ${selectedSupplier}` : '';
        const printContent = `
            <html>
                <head>
                    <title>Reporte de Mermas${supplierTitle}</title>
                    <style>
                        body { font-family: sans-serif; }
                        table { width: 100%; border-collapse: collapse; }
                        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                        th { background-color: #f2f2f2; }
                    </style>
                </head>
                <body>
                    <h1>Reporte de Mermas${supplierTitle}</h1>
                    <table>
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Producto</th>
                                <th>SKU</th>
                                <th>Cantidad</th>
                                <th>Razón</th>
                                <th>Factura Origen</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredRecords.map(r => `
                                <tr>
                                    <td>${r.date}</td>
                                    <td>${r.productName}</td>
                                    <td>${r.sku}</td>
                                    <td>${r.quantity}</td>
                                    <td>${r.reason}</td>
                                    <td>${r.invoiceNumber}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </body>
            </html>
        `;
        printHtml(printContent);
    };

    return (
        <div className="space-y-6">
            <Card title="Registrar Nueva Merma">
                <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        <div className="relative md:col-span-2">
                            <Input
                                label="1. Buscar Producto (SKU, Nombre, Marca, Modelo)"
                                value={searchInput}
                                onChange={e => setSearchInput(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSearchProduct()}
                                placeholder="Ej: FR-001 o Armazón Ray-Ban..."
                                containerClassName="pr-12" // Space for the button
                            />
                            <Button 
                                variant="ghost" 
                                className="!absolute right-0 bottom-0 !px-3 !py-2"
                                onClick={() => setIsScannerOpen(true)}
                                aria-label="Escanear código de barras"
                            >
                                <i className="fa-solid fa-barcode text-2xl text-gray-500"></i>
                            </Button>
                        </div>
                        <Button onClick={() => handleSearchProduct()} isLoading={isLoading} disabled={!searchInput.trim()} themeColor={themeColor}>
                            <i className="fa-solid fa-search mr-2"></i>Buscar Producto
                        </Button>
                    </div>

                    {error && <p className="text-red-600 bg-red-50 p-3 rounded-md">{error}</p>}
                    
                    {foundProduct && (
                        <div className="p-4 border-2 border-dashed border-green-400 bg-green-50 rounded-lg animate-fade-in space-y-4">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">2. Producto Encontrado</h3>
                                <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-sm">
                                    <p><span className="font-semibold">Nombre:</span> {foundProduct.name}</p>
                                    <p><span className="font-semibold">Stock Actual:</span> {foundProduct.stock}</p>
                                    <p><span className="font-semibold">Proveedor:</span> {foundProduct.supplier}</p>
                                    <p>
                                        <span className="font-semibold">Factura Origen:</span> 
                                        {foundInvoice 
                                            ? ` ${foundInvoice.invoiceNumber}`
                                            : (matchingInvoices.length > 1 
                                                ? <span className="text-yellow-600 font-bold ml-1">Selección requerida</span> 
                                                : ' No encontrada')}
                                    </p>
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                                <Input
                                    label="3. Cantidad a dar de baja"
                                    type="number"
                                    value={quantity}
                                    onChange={e => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                    min="1"
                                    max={foundProduct.stock}
                                    style={{backgroundColor: '#fff', color: '#111827'}}
                                />
                                <div className="md:col-span-2">
                                     <label className="block text-base font-medium text-gray-600 mb-1">4. Razón de la Merma</label>
                                    <textarea
                                        value={reason}
                                        onChange={e => setReason(e.target.value)}
                                        rows={2}
                                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-white hover:bg-gray-50 text-gray-900 px-4 py-3"
                                        placeholder="Ej: Producto dañado, vencido, etc."
                                    />
                                </div>
                            </div>

                            <div className="text-right">
                                <Button onClick={handleRegisterShrinkage} themeColor={themeColor} size="lg">
                                    <i className="fa-solid fa-check mr-2"></i>Registrar Merma
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </Card>

            <Card title="Historial de Mermas">
                 <div className="mb-4">
                    <label className="block text-base font-medium text-gray-600 mb-2">Filtrar por Proveedor:</label>
                    <div className="flex flex-wrap gap-2">
                        <Button variant={!selectedSupplier ? 'primary' : 'secondary'} onClick={() => setSelectedSupplier(null)} themeColor={!selectedSupplier ? themeColor : undefined}>Todos</Button>
                        {suppliersWithShrinkage.map(supplierName => (
                            <Button key={supplierName} variant={selectedSupplier === supplierName ? 'primary' : 'secondary'} onClick={() => setSelectedSupplier(supplierName)} themeColor={selectedSupplier === supplierName ? themeColor : undefined}>
                                {supplierName}
                            </Button>
                        ))}
                    </div>
                </div>

                {filteredRecords.length > 0 && (
                    <div className="flex gap-2 mb-4">
                        <Button variant="ghost" onClick={handleCopyToClipboard}>
                            <i className="fa-solid fa-copy mr-2"></i>Copiar Lista
                        </Button>
                        <Button variant="ghost" onClick={handlePrint}>
                            <i className="fa-solid fa-print mr-2"></i>Imprimir Lista
                        </Button>
                    </div>
                )}
                
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Fecha</th>
                                <th scope="col" className="px-6 py-3">Producto</th>
                                <th scope="col" className="px-6 py-3">SKU</th>
                                <th scope="col" className="px-6 py-3 text-center">Cantidad</th>
                                <th scope="col" className="px-6 py-3">Razón</th>
                                <th scope="col" className="px-6 py-3">Factura Origen</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRecords.map(record => (
                                <tr key={record.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4">{record.date}</td>
                                    <td className="px-6 py-4 font-medium">{record.productName}</td>
                                    <td className="px-6 py-4 font-mono">{record.sku}</td>
                                    <td className="px-6 py-4 text-center font-bold text-red-600">{record.quantity}</td>
                                    <td className="px-6 py-4">{record.reason}</td>
                                    <td className="px-6 py-4 font-mono">{record.invoiceNumber}</td>
                                </tr>
                            ))}
                             {filteredRecords.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="text-center py-10 text-gray-500">
                                        No hay mermas registradas para la selección actual.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Producto">
                <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
            </Modal>

            <Modal
                isOpen={isInvoiceSelectionModalOpen}
                onClose={() => setIsInvoiceSelectionModalOpen(false)}
                title="Seleccionar Factura de Origen"
                icon={<i className="fa-solid fa-file-invoice text-blue-600"></i>}
            >
                <p className="mb-4 text-gray-600">Se encontraron múltiples facturas para el producto "{foundProduct?.name}". Por favor, seleccione la factura correcta para registrar la merma.</p>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                    {matchingInvoices.map(inv => (
                        <button 
                            key={inv.id}
                            onClick={() => handleSelectInvoice(inv)}
                            className="w-full text-left p-3 bg-white border border-gray-300 rounded-lg hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <span className="font-semibold">Nº: {inv.invoiceNumber}</span>
                            <span className="text-gray-500 ml-4">Fecha: {inv.invoiceDate}</span>
                            <span className="text-gray-500 ml-4">Total: {formatCurrency(inv.totalAmount)}</span>
                        </button>
                    ))}
                </div>
            </Modal>
        </div>
    );
};

export default Shrinkage;