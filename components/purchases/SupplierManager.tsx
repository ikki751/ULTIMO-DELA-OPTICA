
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Supplier, PurchaseInvoice, InvoicePayment, InventoryProduct, PurchaseInvoiceItem, ChequePaymentDetail, PurchaseOrder } from '../../types';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Modal, { ConfirmModal } from '../ui/Modal';
import Input from '../ui/Input';
import { formatCurrency, formatDateToString, parseDateString, validateRUT, formatRUT, formatChileanMobile, formatChileanLandline, generateEAN13 } from '../../utils/formatter';
import DatePickerInput from '../ui/DatePickerInput';
import { InventoryData, ColorInfo, LensFilters, GridData, CellData, CylinderData, ContactLensFilters } from '../../pages/inventory/types';
import { SPHERE_VALUES, CYLINDER_VALUES, INITIAL_GRID_FILTERS, INITIAL_FILTER_OPTIONS, INITIAL_CONTACT_LENS_GRID_FILTERS, INITIAL_CONTACT_LENS_FILTER_OPTIONS } from '../../pages/inventory/constants';
import CrystalDefinition from '../inventory/CrystalDefinition';
import FilterSelect from '../../pages/inventory/FilterSelect';
import QrScanner from '../ui/QrScanner';
import { printBarcode } from '../../utils/print';
import JsBarcode from 'jsbarcode';

// Props for child components
interface LensInvoiceManagerProps {
    suppliers: Supplier[];
    setGridInventoryData: React.Dispatch<React.SetStateAction<InventoryData>>;
    gridColors: ColorInfo[];
    setGridColors: React.Dispatch<React.SetStateAction<ColorInfo[]>>;
    gridFilterOptions: Record<keyof LensFilters, string[]>;
    setGridFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof LensFilters, string[]>>>;
    themeColor: string;
    onOpenSupplierModal: (supplier: Supplier | null) => void;
}

interface ContactLensInvoiceManagerProps {
    suppliers: Supplier[];
    setContactLensGridData: React.Dispatch<React.SetStateAction<InventoryData>>;
    contactLensFilterOptions: Record<keyof ContactLensFilters, string[]>;
    setContactLensFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof ContactLensFilters, string[]>>>;
    themeColor: string;
    onOpenSupplierModal: (supplier: Supplier | null) => void;
}

interface PurchasesProps {
    purchaseOrders: PurchaseOrder[];
    setPurchaseOrders: React.Dispatch<React.SetStateAction<PurchaseOrder[]>>;
    suppliers: Supplier[];
    setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
    inventory: InventoryProduct[];
    onCompletePurchase: (order: PurchaseOrder) => void;
    themeColor: string;
    branchId: string;
    tenantId: string;
    purchaseInvoices: PurchaseInvoice[];
    onSaveInvoice: (invoice: PurchaseInvoice) => void;
    onUpdateInvoicePayment: (invoiceId: string, payments: InvoicePayment[]) => void;
    gridInventoryData: InventoryData;
    setGridInventoryData: React.Dispatch<React.SetStateAction<InventoryData>>;
    gridColors: ColorInfo[];
    setGridColors: React.Dispatch<React.SetStateAction<ColorInfo[]>>;
    gridFilterOptions: Record<keyof LensFilters, string[]>;
    setGridFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof LensFilters, string[]>>>;
    contactLensGridData: InventoryData;
    setContactLensGridData: React.Dispatch<React.SetStateAction<InventoryData>>;
    contactLensFilterOptions: Record<keyof ContactLensFilters, string[]>;
    setContactLensFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof ContactLensFilters, string[]>>>;
    productTypes: string[];
    onAddProductType: (newType: string) => void;
}

interface SupplierManagerProps extends PurchasesProps {
    onOpenSupplierModal: (supplier: Supplier | null) => void;
}

const getRandomLightColor = () => {
    const letters = '89ABCDEF'; // High values for lighter colors
    let color = '#';
    for (let i = 0; i < 6; i++) {
        color += letters[Math.floor(Math.random() * 16) % letters.length];
    }
    return color;
};

// --- SUB-COMPONENT: Invoice Detail Modal ---
const InvoiceDetailModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    invoice: PurchaseInvoice;
    themeColor: string;
}> = ({ isOpen, onClose, invoice, themeColor }) => {
    const paidAmount = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    const balance = invoice.totalAmount - paidAmount;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Detalle de Factura Nº ${invoice.invoiceNumber}`} footer={<Button onClick={onClose} themeColor={themeColor}>Cerrar</Button>}>
            <div className="space-y-6">
                {/* Header Info */}
                <div className="grid grid-cols-2 gap-4 text-sm bg-gray-50 p-3 rounded-lg border">
                    <div>
                        <p className="text-gray-500 font-medium">Fecha Emisión</p>
                        <p className="font-bold text-gray-800">{invoice.invoiceDate}</p>
                    </div>
                    <div>
                        <p className="text-gray-500 font-medium">Monto Total</p>
                        <p className="font-bold text-gray-800">{formatCurrency(invoice.totalAmount)}</p>
                    </div>
                    <div>
                        <p className="text-gray-500 font-medium">Pagado</p>
                        <p className="font-bold text-green-600">{formatCurrency(paidAmount)}</p>
                    </div>
                    <div>
                        <p className="text-gray-500 font-medium">Por Pagar</p>
                        <p className="font-bold text-red-600">{formatCurrency(balance)}</p>
                    </div>
                </div>

                {/* Items List */}
                <div>
                    <h4 className="font-bold text-gray-700 mb-2 border-b pb-1">Items de la Factura</h4>
                    <div className="max-h-48 overflow-y-auto border rounded-md">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-gray-100 text-gray-600 sticky top-0">
                                <tr>
                                    <th className="p-2">SKU</th>
                                    <th className="p-2">Producto</th>
                                    <th className="p-2 text-center">Cant.</th>
                                    <th className="p-2 text-right">Neto U.</th>
                                    <th className="p-2 text-right">Total</th>
                                </tr>
                            </thead>
                            <tbody>
                                {invoice.items.map((item, idx) => (
                                    <tr key={`${item.sku}-${idx}`} className="border-b hover:bg-gray-50 bg-white">
                                        <td className="p-2 font-mono text-gray-800 text-gray-800">{item.sku}</td>
                                        <td className="p-2 text-gray-800">
                                            <p className="font-semibold">{item.productName}</p>
                                            <p className="text-gray-500">{item.marca} {item.model} {item.color}</p>
                                        </td>
                                        <td className="p-2 text-center text-gray-800">{item.quantity}</td>
                                        <td className="p-2 text-right text-gray-800">{formatCurrency(item.netPrice)}</td>
                                        <td className="p-2 text-right font-medium text-gray-800">{formatCurrency(item.totalPrice)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Payment History */}
                <div>
                    <h4 className="font-bold text-gray-700 mb-2 border-b pb-1">Historial de Pagos</h4>
                    {invoice.payments.length === 0 ? (
                        <p className="text-sm text-gray-500 italic">No se han registrado pagos.</p>
                    ) : (
                        <div className="max-h-40 overflow-y-auto border rounded-md">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-gray-100 text-gray-600 sticky top-0">
                                    <tr>
                                        <th className="p-2">Fecha</th>
                                        <th className="p-2">Método</th>
                                        <th className="p-2">Detalle</th>
                                        <th className="p-2 text-right">Monto</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {invoice.payments.map((payment, idx) => (
                                        <tr key={payment.id} className="border-b hover:bg-gray-50 bg-white">
                                            <td className="p-2 text-gray-800">{payment.date}</td>
                                            <td className="p-2 font-medium text-gray-800">{payment.method}</td>
                                            <td className="p-2 text-gray-800">
                                                {payment.method === 'Cheque' && payment.cheques && payment.cheques.length > 0 
                                                    ? `Nº ${payment.cheques[0].number} (${payment.cheques[0].bank}) - Cobro: ${payment.cheques[0].dueDate}`
                                                    : payment.notes || '-'}
                                            </td>
                                            <td className="p-2 text-right font-bold text-gray-800">{formatCurrency(payment.amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
};

// --- SUB-COMPONENT: Payment Registration Modal ---
const PaymentRegistrationModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    invoice: PurchaseInvoice;
    onRegisterPayment: (payment: InvoicePayment) => void;
    themeColor: string;
}> = ({ isOpen, onClose, invoice, onRegisterPayment, themeColor }) => {
    const paidSoFar = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    const balance = Math.max(0, invoice.totalAmount - paidSoFar);

    const [amount, setAmount] = useState<string>(balance.toString());
    const [date, setDate] = useState<string>(formatDateToString(new Date()));
    const [method, setMethod] = useState<InvoicePayment['method']>('Pago en Efectivo');
    const [notes, setNotes] = useState('');
    
    // Cheque specific fields
    const [chequeBank, setChequeBank] = useState('');
    const [chequeNumber, setChequeNumber] = useState('');
    const [chequeDate, setChequeDate] = useState(formatDateToString(new Date()));

    useEffect(() => {
        if (isOpen) {
            // Reset fields when opening
            setAmount(balance.toString());
            setDate(formatDateToString(new Date()));
            setMethod('Pago en Efectivo');
            setNotes('');
            setChequeBank('');
            setChequeNumber('');
            setChequeDate(formatDateToString(new Date()));
        }
    }, [isOpen, balance]);

    const handleSave = () => {
        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            alert('Por favor ingrese un monto válido.');
            return;
        }
        if (numAmount > balance) {
            alert(`El monto no puede exceder el saldo pendiente (${formatCurrency(balance)}).`);
            return;
        }

        const newPayment: InvoicePayment = {
            id: `pay-${Date.now()}`,
            date,
            amount: numAmount,
            method,
            notes: notes,
        };

        if (method === 'Cheque') {
            if (!chequeBank || !chequeNumber || !chequeDate) {
                alert('Para pagos con cheque, debe completar Banco, Número y Fecha de Cobro.');
                return;
            }
            newPayment.cheques = [{
                bank: chequeBank,
                number: chequeNumber,
                amount: numAmount,
                dueDate: chequeDate
            }];
        }

        onRegisterPayment(newPayment);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Registrar Pago de Factura">
            <div className="space-y-4">
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 flex justify-between items-center">
                    <span className="text-blue-800 font-medium">Saldo Pendiente:</span>
                    <span className="text-blue-800 font-bold text-lg">{formatCurrency(balance)}</span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <DatePickerInput label="Fecha del Pago" selected={parseDateString(date)} onChange={d => setDate(formatDateToString(d))} maxDate={new Date()} />
                    <Input label="Monto a Pagar" type="number" value={amount} onChange={e => setAmount(e.target.value)} max={balance} />
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Método de Pago</label>
                    <select 
                        value={method} 
                        onChange={e => setMethod(e.target.value as any)} 
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-3 py-2"
                    >
                        <option value="Pago en Efectivo">Pago Total Efectivo</option>
                        <option value="Abono en Efectivo">Abono Efectivo</option>
                        <option value="Tarjeta de Débito">Tarjeta de Débito</option>
                        <option value="Tarjeta de Crédito">Tarjeta de Crédito</option>
                        <option value="Transferencia">Transferencia Bancaria</option>
                        <option value="Cheque">Cheque</option>
                    </select>
                </div>

                {method === 'Cheque' && (
                    <div className="p-3 bg-gray-50 rounded-md border border-gray-200 space-y-3 animate-fade-in">
                        <h5 className="font-bold text-gray-700 text-sm border-b pb-1">Detalles del Cheque</h5>
                        <div className="grid grid-cols-2 gap-3">
                            <Input label="Banco" value={chequeBank} onChange={e => setChequeBank(e.target.value)} placeholder="Ej: Banco de Chile" />
                            <Input label="Número de Cheque" value={chequeNumber} onChange={e => setChequeNumber(e.target.value)} placeholder="Ej: 12345678" />
                        </div>
                        <DatePickerInput label="Fecha de Cobro (Vencimiento)" selected={parseDateString(chequeDate)} onChange={d => setChequeDate(formatDateToString(d))} />
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Notas Adicionales</label>
                    <textarea 
                        value={notes} 
                        onChange={e => setNotes(e.target.value)} 
                        rows={2}
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm transition bg-white px-3 py-2"
                        placeholder="Comentarios opcionales..."
                    />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button onClick={handleSave} themeColor={themeColor}>Confirmar Pago</Button>
                </div>
            </div>
        </Modal>
    );
};


export const LensInvoiceManager: React.FC<LensInvoiceManagerProps> = ({ suppliers, setGridInventoryData, gridColors, setGridColors, gridFilterOptions, setGridFilterOptions, themeColor, onOpenSupplierModal }) => {
    const [selectedSupplierId, setSelectedSupplierId] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [invoiceDate, setInvoiceDate] = useState(formatDateToString(new Date()));
    const [filters, setFilters] = useState<LensFilters>(INITIAL_GRID_FILTERS);
    const [items, setItems] = useState<{ sph: string; cyl: string; quantity: number; cost: number; sku: string }[]>([]);
    const [newItem, setNewItem] = useState({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | '' }>({ text: '', type: '' });
    const [addItemStatusMessage, setAddItemStatusMessage] = useState<{ text: string; type: 'error' } | null>(null);

    const isFormEnabled = selectedSupplierId && invoiceNumber.trim() !== '';

    // Helper to sanitize for SKU generation
    const sanitize = (text: string, length: number = 3) => {
        return text ? text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, length) : 'XXX';
    };

    useEffect(() => {
        if (selectedSupplierId) {
            setStatusMessage({ text: '', type: '' });
        }
    }, [selectedSupplierId]);
    
    const handleFiltersChange = (updates: Partial<LensFilters>) => {
        setFilters(prev => ({ ...prev, ...updates }));
    };

    const handleAddFilterOption = (filterName: keyof LensFilters, newOption: string) => {
        setGridFilterOptions(prev => {
            const currentOptions = prev[filterName] || [];
            if (currentOptions.includes(newOption)) return prev;
            return {
                ...prev,
                [filterName]: [...currentOptions, newOption]
            };
        });
        handleFiltersChange({ [filterName]: newOption });
    };

    const handleAddItem = () => {
        setAddItemStatusMessage(null);
        const quantity = parseInt(newItem.quantity, 10);
        const cost = parseFloat(newItem.cost);
        const errors = [];
    
        if (isNaN(quantity) || quantity <= 0) {
            errors.push("una cantidad válida (> 0)");
        }
        if (isNaN(cost) || cost < 0) {
            errors.push("un costo válido (>= 0)");
        }
    
        if (errors.length > 0) {
            setAddItemStatusMessage({ text: `Por favor, ingrese ${errors.join(' y ')}.`, type: 'error' });
            return;
        }

        const supplierObj = suppliers.find(s => s.id === selectedSupplierId);
        const supPrefix = sanitize(supplierObj?.name || 'GEN', 3);
        const design = sanitize(filters.foco, 3);
        const mat = sanitize(filters.material, 3);
        const ind = filters.indiceRefraccion.replace('.', '');
        const trat = sanitize(filters.tratamiento === 'Sin Tratamiento' ? 'SIN' : filters.tratamiento, 3);
        const colVal = filters.fotocromatico !== 'Sin Fotocromático' ? filters.fotocromatico : filters.color;
        const col = sanitize(colVal, 3);
        
        const sku = `${supPrefix}-${design}${mat}${ind}-${trat}-${col}-${newItem.sph}-${newItem.cyl}`;
    
        setItems(prev => [...prev, { sph: newItem.sph, cyl: newItem.cyl, quantity, cost, sku }]);
        setNewItem({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    };

    const handleRemoveItem = (indexToRemove: number) => {
        setItems(prev => prev.filter((_, index) => index !== indexToRemove));
    };

    const totalAmount = useMemo(() => {
        return items.reduce((sum, item) => {
            const net = Number(item.cost) || 0;
            const qty = Number(item.quantity) || 0;
            const total = net * qty;
            const vat = total * 0.19;
            return sum + total + vat;
        }, 0);
    }, [items]);

    const handleSaveInvoice = () => {
        setStatusMessage({ text: '', type: '' });
        if (!selectedSupplierId) {
            setStatusMessage({ text: 'Debe seleccionar un proveedor.', type: 'error' });
            return;
        }
        if (!invoiceNumber.trim()) {
            setStatusMessage({ text: 'Debe ingresar un número de factura.', type: 'error' });
            return;
        }
        if (items.length === 0) {
            setStatusMessage({ text: 'Debe agregar al menos un ítem a la factura.', type: 'error' });
            return;
        }

        const gridKey = (Object.keys(filters) as Array<keyof LensFilters>).sort().map(key => filters[key]).join('|');
        
        let updatedColors = [...gridColors];
        let colorsChanged = false;
        
        items.forEach(item => {
             const existingColor = updatedColors.find(c => c.price === item.cost);
             if (!existingColor) {
                 const newColorValue = getRandomLightColor();
                 const newColorInfo = {
                        name: `Costo ${formatCurrency(item.cost)}`,
                        value: newColorValue,
                        price: item.cost,
                        textColor: 'text-gray-900'
                 };
                 updatedColors.push(newColorInfo);
                 colorsChanged = true;
             }
        });

        if (colorsChanged) {
            setGridColors(updatedColors);
        }

        setGridInventoryData(prevData => {
            const newData = JSON.parse(JSON.stringify(prevData)) as InventoryData;
            const newGrid: GridData = newData[gridKey] || {};
            
            items.forEach(item => {
                const colorInfo = updatedColors.find(c => c.price === item.cost);
                const colorValue = colorInfo ? colorInfo.value : '#FFFFFF'; 

                if (!newGrid[item.sph]) newGrid[item.sph] = {};
                const currentCell: CellData = newGrid[item.sph][item.cyl] || { stock: 0, color: colorValue };
                
                newGrid[item.sph][item.cyl] = {
                    ...currentCell,
                    stock: currentCell.stock + item.quantity,
                    color: colorValue
                };
            });
            
            newData[gridKey] = newGrid;
            return newData;
        });

        setStatusMessage({ text: 'Carga Exitosa', type: 'success' });
        setTimeout(() => setStatusMessage({ text: '', type: '' }), 3000);

        setItems([]);
        setInvoiceNumber('');
        setNewItem({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    };
    

    return (
        <Card title="Facturación Cristales" actions={<Button onClick={() => onOpenSupplierModal(null)} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nuevo Proveedor</Button>}>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                    <label className="block text-base font-medium text-gray-700 mb-1">Proveedor</label>
                    <select value={selectedSupplierId} onChange={e => setSelectedSupplierId(e.target.value)} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                        <option value="">Seleccione proveedor...</option>
                        {suppliers.filter(s => s.type === 'Cristales').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </div>
                <Input 
                    label="Número Factura" 
                    value={invoiceNumber} 
                    onChange={e => setInvoiceNumber(e.target.value.replace(/\D/g, ''))} 
                    maxLength={15}
                    type="text"
                    inputMode="numeric"
                />
                <DatePickerInput label="Fecha Factura" selected={parseDateString(invoiceDate)} onChange={date => setInvoiceDate(formatDateToString(date))} />
            </div>

            {!isFormEnabled && (
                <div className="text-center p-3 my-4 bg-gray-100 text-gray-500 rounded-md">
                    <p>Por favor, seleccione un proveedor e ingrese el número de factura para continuar.</p>
                </div>
            )}

            <div style={{opacity: isFormEnabled ? 1 : 0.5, pointerEvents: isFormEnabled ? 'auto' : 'none'}}>
                <div className="mt-6 pt-6 border-t">
                    <h2 className="text-xl font-bold mb-4 text-gray-700">1. Definir Cristal Base para la Carga</h2>
                    <CrystalDefinition 
                        filters={filters}
                        onFiltersChange={handleFiltersChange}
                        filterOptions={gridFilterOptions}
                        onAddFilterOption={handleAddFilterOption}
                        canAddOptions={false}
                    />
                </div>

                <div className="mt-6 pt-6 border-t">
                    <h2 className="text-xl font-bold mb-4 text-gray-700">2. Añadir Items a la Factura</h2>
                    <div className="p-4 bg-gray-50 rounded-lg">
                        <h3 className="font-semibold text-lg mb-2 text-gray-800">Añadir por Graduación</h3>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
                            <div>
                                <label className="text-sm font-medium text-gray-700">ESF</label>
                                <select value={newItem.sph} onChange={e => setNewItem(p => ({...p, sph: e.target.value}))} className="p-2 border rounded-md w-full mt-1">
                                    {SPHERE_VALUES.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-700">CIL</label>
                                <select value={newItem.cyl} onChange={e => setNewItem(p => ({...p, cyl: e.target.value}))} className="p-2 border rounded-md w-full mt-1">
                                    {CYLINDER_VALUES.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <Input label="Cantidad" type="number" value={newItem.quantity} onChange={e => setNewItem(p => ({...p, quantity: e.target.value}))} />
                            <Input label="Costo U." type="number" value={newItem.cost} onChange={e => setNewItem(p => ({...p, cost: e.target.value}))} />
                            <Button onClick={handleAddItem} themeColor={themeColor}>Añadir Item</Button>
                        </div>
                        {addItemStatusMessage && (
                            <div className="mt-2 text-sm font-semibold text-red-600">
                                <i className="fa-solid fa-exclamation-circle mr-2"></i>
                                {addItemStatusMessage.text}
                            </div>
                        )}
                    </div>

                    {items.length > 0 && (
                        <div className="mt-4 max-h-60 overflow-y-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-100 sticky top-0">
                                    <tr>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">SKU</th>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Esf</th>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Cil</th>
                                        <th className="p-2 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">Cantidad</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Costo U.</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Total Neto</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">IVA</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Total</th>
                                        <th className="p-2 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="text-gray-800">
                                    {items.map((item, index) => {
                                        const subtotal = item.cost * item.quantity;
                                        const iva = subtotal * 0.19;
                                        const total = subtotal + iva;
                                        return (
                                            <tr key={index} className="border-b hover:bg-gray-50">
                                                <td className="p-2 font-mono text-xs font-bold text-gray-800 whitespace-nowrap" title={item.sku}>{item.sku}</td>
                                                <td className="p-2 font-mono text-gray-800">{item.sph}</td>
                                                <td className="p-2 font-mono text-gray-800">{item.cyl}</td>
                                                <td className="p-2 text-center text-gray-900 font-bold">{item.quantity}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(item.cost)}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(subtotal)}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(iva)}</td>
                                                <td className="p-2 text-right font-bold text-gray-900">{formatCurrency(total)}</td>
                                                <td className="p-2 text-center">
                                                    <Button size="sm" variant="danger-ghost" onClick={() => handleRemoveItem(index)}>
                                                        <i className="fa-solid fa-trash"></i>
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="mt-6 pt-4 border-t flex justify-between items-center gap-6">
                        <div>
                            {statusMessage.text && (
                                <div className={`p-3 border-l-4 font-bold animate-fade-in flex items-center gap-2 ${statusMessage.type === 'success' ? 'bg-green-100 border-green-500 text-green-700' : 'bg-red-100 border-red-500 text-red-700'}`}>
                                    {statusMessage.type === 'success' ? <i className="fa-solid fa-check-circle text-xl"></i> : <i className="fa-solid fa-triangle-exclamation text-xl"></i>}
                                    <p>{statusMessage.text}</p>
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-6">
                            <div className="text-right">
                                <p className="text-gray-700 font-semibold">Total Neto: {formatCurrency(totalAmount / 1.19)}</p>
                                <p className="text-gray-700 font-semibold">IVA (19%): {formatCurrency(totalAmount - (totalAmount / 1.19))}</p>
                                <p className="text-xl font-bold text-gray-900">Total Factura: {formatCurrency(totalAmount)}</p>
                            </div>
                            <Button onClick={handleSaveInvoice} size="lg" themeColor={themeColor}>Guardar Factura y Actualizar Stock</Button>
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    );
};

const filterLabels: Record<keyof ContactLensFilters, string> = {
    foco: 'Foco',
    material: 'Material',
    marca: 'Marca',
    nombreProducto: 'Nombre del Producto',
    dk: 'DK (Permeabilidad O₂)',
    color: 'Color',
    curvaBase: 'Curva Base',
    diametro: 'Diámetro',
    especial: 'Tipo Especial',
    adicion: 'Adición',
};

export const ContactLensInvoiceManager: React.FC<ContactLensInvoiceManagerProps> = ({ suppliers, setContactLensGridData, contactLensFilterOptions, setContactLensFilterOptions, themeColor, onOpenSupplierModal }) => {
    const [selectedSupplierId, setSelectedSupplierId] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [invoiceDate, setInvoiceDate] = useState(formatDateToString(new Date()));
    const [filters, setFilters] = useState<ContactLensFilters>(INITIAL_CONTACT_LENS_GRID_FILTERS);
    const [items, setItems] = useState<{ sph: string; cyl: string; quantity: number; cost: number; sku: string }[]>([]);
    const [newItem, setNewItem] = useState({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' | '' }>({ text: '', type: '' });
    const [addItemStatusMessage, setAddItemStatusMessage] = useState<{ text: string; type: 'error' } | null>(null);
    
    // Define helper within component to use
    const sanitize = (text: string, length: number = 3) => {
        return text ? text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().substring(0, length) : 'XXX';
    };

    const isFormEnabled = selectedSupplierId && invoiceNumber.trim() !== '';

    useEffect(() => {
        if (selectedSupplierId) {
            setStatusMessage({ text: '', type: '' });
        }
    }, [selectedSupplierId]);

    const dynamicFilterOptions = useMemo(() => {
        // Logic to update available options based on dependencies
        // Simplified for this view to just return current options
        return contactLensFilterOptions;
    }, [contactLensFilterOptions]);
    
    const handleFilterChange = (filterName: keyof ContactLensFilters, value: string) => {
        setFilters(prevFilters => ({...prevFilters, [filterName]: value}));
    };
    
    const handleAddFilterOption = (filterName: keyof ContactLensFilters, newOption: string) => {
        setContactLensFilterOptions(prevOptions => {
            const currentOptions = prevOptions[filterName] || [];
            if (currentOptions.includes(newOption)) return prevOptions;
            return { ...prevOptions, [filterName]: [...currentOptions, newOption].sort() };
        });
        handleFilterChange(filterName, newOption);
    };

    const handleAddItem = () => {
        setAddItemStatusMessage(null);
        const quantity = parseInt(newItem.quantity, 10);
        const cost = parseFloat(newItem.cost);
        const errors = [];
        if (isNaN(quantity) || quantity <= 0) {
            errors.push("una cantidad válida (> 0)");
        }
        if (isNaN(cost) || cost <= 0) {
            errors.push("un costo válido (> 0)");
        }
    
        if (errors.length > 0) {
            setAddItemStatusMessage({ text: `Por favor, ingrese ${errors.join(' y ')}.`, type: 'error' });
            return;
        }

        const supplierObj = suppliers.find(s => s.id === selectedSupplierId);
        const supPrefix = sanitize(supplierObj?.name || 'GEN', 3);
        const brand = sanitize(filters.marca, 3);
        const prod = sanitize(filters.nombreProducto, 3);
        const type = sanitize(filters.foco, 2);
        const sku = `${supPrefix}-CL-${brand}${prod}-${type}-${newItem.sph}-${newItem.cyl}`;

        setItems(prev => [...prev, { sph: newItem.sph, cyl: newItem.cyl, quantity, cost, sku }]);
        setNewItem({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    };

    const handleRemoveItem = (indexToRemove: number) => {
        setItems(prev => prev.filter((_, index) => index !== indexToRemove));
    };

    const totalAmount = useMemo(() => {
        return items.reduce((sum, item) => {
            const net = Number(item.cost) || 0;
            const qty = Number(item.quantity) || 0;
            const total = net * qty;
            const vat = total * 0.19;
            return sum + total + vat;
        }, 0);
    }, [items]);

    const handleSaveInvoice = () => {
        setStatusMessage({ text: '', type: '' });
        if (!selectedSupplierId) {
            setStatusMessage({ text: 'Debe seleccionar un proveedor.', type: 'error' });
            return;
        }
        if (!invoiceNumber.trim()) {
            setStatusMessage({ text: 'Debe ingresar un número de factura.', type: 'error' });
            return;
        }
        if (items.length === 0) {
            setStatusMessage({ text: 'Debe agregar al menos un ítem a la factura.', type: 'error' });
            return;
        }

        const gridKey = (Object.keys(filters) as Array<keyof ContactLensFilters>).sort().map(key => filters[key]).join('|');
        const defaultColor = '#dbeafe';

        setContactLensGridData(prevData => {
            const newData = JSON.parse(JSON.stringify(prevData)) as InventoryData;
            const newGrid: GridData = newData[gridKey] || {};
            
            items.forEach(item => {
                if (!newGrid[item.sph]) newGrid[item.sph] = {};
                const currentCell: CellData = newGrid[item.sph][item.cyl] || { stock: 0, color: defaultColor };
                
                newGrid[item.sph][item.cyl] = {
                    ...currentCell,
                    stock: currentCell.stock + item.quantity,
                    color: currentCell.color || defaultColor,
                };
            });
            
            newData[gridKey] = newGrid;
            return newData;
        });

        setStatusMessage({ text: 'Carga Exitosa', type: 'success' });
        setTimeout(() => setStatusMessage({ text: '', type: '' }), 3000);

        setItems([]);
        setInvoiceNumber('');
        setNewItem({ sph: '0.00', cyl: '0.00', quantity: '0', cost: '' });
    };

    return (
        <Card title="Facturación Lente Contacto" actions={<Button onClick={() => onOpenSupplierModal(null)} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nuevo Proveedor</Button>}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                    <label className="block text-base font-medium text-gray-700 mb-1">Proveedor</label>
                    <select value={selectedSupplierId} onChange={e => setSelectedSupplierId(e.target.value)} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                        <option value="">Seleccione proveedor...</option>
                        {suppliers.filter(s => s.type === 'Lente Contacto').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </div>
                <Input 
                    label="Número Factura" 
                    value={invoiceNumber} 
                    onChange={e => setInvoiceNumber(e.target.value.replace(/\D/g, ''))} 
                    maxLength={15}
                    type="text"
                    inputMode="numeric"
                />
                <DatePickerInput label="Fecha Factura" selected={parseDateString(invoiceDate)} onChange={date => setInvoiceDate(formatDateToString(date))} />
            </div>

            {!isFormEnabled && (
                <div className="text-center p-3 my-4 bg-gray-100 text-gray-500 rounded-md">
                    <p>Por favor, seleccione un proveedor e ingrese el número de factura para continuar.</p>
                </div>
            )}

            <div style={{opacity: isFormEnabled ? 1 : 0.5, pointerEvents: isFormEnabled ? 'auto' : 'none'}}>
                <div className="mt-6 pt-6 border-t">
                    <h2 className="text-xl font-bold mb-4 text-gray-700">1. Definir Lente de Contacto Base para la Carga</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {(Object.keys(filterLabels) as Array<keyof ContactLensFilters>).map(key => (
                            <FilterSelect
                                key={key}
                                label={filterLabels[key]}
                                name={key}
                                value={filters[key]}
                                options={dynamicFilterOptions[key] || []}
                                onChange={(name, value) => handleFilterChange(name as keyof ContactLensFilters, value)}
                                onAdd={(name, newOption) => handleAddFilterOption(name as keyof ContactLensFilters, newOption)}
                                disabled={!dynamicFilterOptions[key] || dynamicFilterOptions[key].length === 0}
                                canAdd={['nombreProducto'].includes(key)}
                            />
                        ))}
                    </div>
                </div>

                <div className="mt-6 pt-6 border-t">
                    <h2 className="text-xl font-bold mb-4 text-gray-700">2. Añadir Items a la Factura</h2>
                    <div className="p-4 bg-gray-50 rounded-lg">
                        <h3 className="font-semibold text-lg mb-2 text-gray-800">Añadir por Graduación</h3>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 items-end">
                            <div>
                                <label className="text-sm font-medium text-gray-700">ESF</label>
                                <select value={newItem.sph} onChange={e => setNewItem(p => ({...p, sph: e.target.value}))} className="p-2 border rounded-md w-full mt-1">
                                    {SPHERE_VALUES.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-gray-700">CIL</label>
                                <select value={newItem.cyl} onChange={e => setNewItem(p => ({...p, cyl: e.target.value}))} className="p-2 border rounded-md w-full mt-1">
                                    {CYLINDER_VALUES.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <Input label="Cantidad" type="number" value={newItem.quantity} onChange={e => setNewItem(p => ({...p, quantity: e.target.value}))} />
                            <Input label="Costo U." type="number" value={newItem.cost} onChange={e => setNewItem(p => ({...p, cost: e.target.value}))} />
                            <Button onClick={handleAddItem} themeColor={themeColor}>Añadir Item</Button>
                        </div>
                        {addItemStatusMessage && (
                            <div className="mt-2 text-sm font-semibold text-red-600">
                                <i className="fa-solid fa-exclamation-circle mr-2"></i>
                                {addItemStatusMessage.text}
                            </div>
                        )}
                    </div>

                    {items.length > 0 && (
                        <div className="mt-4 max-h-60 overflow-y-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-100 sticky top-0">
                                    <tr>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">SKU</th>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Esf</th>
                                        <th className="p-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Cil</th>
                                        <th className="p-2 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">Cantidad</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Costo U.</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Total Neto</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">IVA</th>
                                        <th className="p-2 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Total</th>
                                        <th className="p-2 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="text-gray-800">
                                    {items.map((item, index) => {
                                        const subtotal = item.cost * item.quantity;
                                        const iva = subtotal * 0.19;
                                        const total = subtotal + iva;
                                        return (
                                            <tr key={index} className="border-b hover:bg-gray-50">
                                                <td className="p-2 font-mono text-xs font-bold text-gray-800">{item.sku}</td>
                                                <td className="p-2 font-mono text-gray-800">{item.sph}</td>
                                                <td className="p-2 font-mono text-gray-800">{item.cyl}</td>
                                                <td className="p-2 text-center text-gray-900 font-bold">{item.quantity}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(item.cost)}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(subtotal)}</td>
                                                <td className="p-2 text-right text-gray-800">{formatCurrency(iva)}</td>
                                                <td className="p-2 text-right font-bold text-gray-900">{formatCurrency(total)}</td>
                                                <td className="p-2 text-center">
                                                    <Button size="sm" variant="danger-ghost" onClick={() => handleRemoveItem(index)}>
                                                        <i className="fa-solid fa-trash"></i>
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="mt-6 pt-4 border-t flex justify-between items-center gap-6">
                        <div>
                            {statusMessage.text && (
                                <div className={`p-3 border-l-4 font-bold animate-fade-in flex items-center gap-2 ${statusMessage.type === 'success' ? 'bg-green-100 border-green-500 text-green-700' : 'bg-red-100 border-red-500 text-red-700'}`}>
                                    {statusMessage.type === 'success' ? <i className="fa-solid fa-check-circle text-xl"></i> : <i className="fa-solid fa-triangle-exclamation text-xl"></i>}
                                    <p>{statusMessage.text}</p>
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-6">
                            <div className="text-right">
                                <p className="text-gray-700 font-semibold">Total Neto: {formatCurrency(totalAmount / 1.19)}</p>
                                <p className="text-gray-700 font-semibold">IVA (19%): {formatCurrency(totalAmount - (totalAmount / 1.19))}</p>
                                <p className="text-xl font-bold text-gray-900">Total Factura: {formatCurrency(totalAmount)}</p>
                            </div>
                            <Button onClick={handleSaveInvoice} size="lg" themeColor={themeColor}>Guardar Factura y Actualizar Stock</Button>
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    );
};

export const ProductInvoiceForm: React.FC<Omit<SupplierManagerProps, 'onOpenSupplierModal' | 'setSuppliers' | 'purchaseInvoices' | 'onUpdateInvoicePayment'>> = ({ suppliers, onSaveInvoice, inventory, themeColor, branchId, tenantId, productTypes, onAddProductType }) => {
    const [selectedSupplierId, setSelectedSupplierId] = useState('');
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [invoiceDate, setInvoiceDate] = useState(formatDateToString(new Date()));
    const [items, setItems] = useState<PurchaseInvoiceItem[]>([]);
    
    const [itemSearch, setItemSearch] = useState('');
    const [isAddingNewProduct, setIsAddingNewProduct] = useState(false);
    const [newProduct, setNewProduct] = useState({
        sku: '',
        productName: 'Armazones',
        marca: '',
        model: '',
        color: '',
        quantity: 1,
        netPrice: 0
    });
    
    const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);
    const [newTypeName, setNewTypeName] = useState('');

    const searchRef = useRef<HTMLDivElement>(null);
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    
    // Scanner state
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);

    // Print Modal State
    const [printSkuData, setPrintSkuData] = useState<{sku: string, name: string, quantity: number} | null>(null);
    const barcodeCanvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (printSkuData && barcodeCanvasRef.current) {
            // Check format based on 13 numeric digits
            const isEAN13 = /^\d{13}$/.test(printSkuData.sku);
            const format = isEAN13 ? "EAN13" : "CODE128";

            try {
                JsBarcode(barcodeCanvasRef.current, printSkuData.sku, {
                    format: format,
                    width: 2,
                    height: 50,
                    displayValue: true,
                    fontSize: 14,
                    margin: 10,
                    textMargin: 0
                });
            } catch (error) {
                console.error("Error generating barcode preview:", error);
            }
        }
    }, [printSkuData]);

    const isFormEnabled = selectedSupplierId && invoiceNumber.trim() !== '';

    const supplierProducts = useMemo(() => {
        if (!selectedSupplierId) return [];
        const supplier = suppliers.find(s => s.id === selectedSupplierId);
        if (!supplier) return [];
        return inventory.filter(p => p.supplier === supplier.name);
    }, [selectedSupplierId, inventory, suppliers]);

    const searchResults = useMemo(() => {
        if (!isSearchFocused) return [];
        if (!itemSearch) return supplierProducts.slice(0, 5);

        const lowerCaseSearch = itemSearch.toLowerCase();
        return supplierProducts.filter(p => 
            p.sku.toLowerCase().includes(lowerCaseSearch) || 
            p.name.toLowerCase().includes(lowerCaseSearch)
        ).slice(0, 5);
    }, [itemSearch, isSearchFocused, supplierProducts]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
                setIsSearchFocused(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Auto-generate EAN13 SKU for new product
    useEffect(() => {
        if (isAddingNewProduct) {
            // Use EAN13 generator instead of semantic construction
            // Only generate if SKU is empty to avoid overwriting if user manually entered something (though we can make it readonly)
            if (!newProduct.sku) {
                const autoSku = generateEAN13();
                setNewProduct(prev => ({ ...prev, sku: autoSku }));
            }
        }
    }, [isAddingNewProduct]);

    const isNewProductValid = useMemo(() => {
        return (
            (newProduct.sku || '').trim() !== '' &&
            (newProduct.productName || '').trim() !== '' &&
            (newProduct.marca || '').trim() !== '' &&
            (newProduct.model || '').trim() !== '' &&
            (newProduct.color || '').trim() !== '' &&
            newProduct.quantity > 0 &&
            newProduct.netPrice >= 0
        );
    }, [newProduct]);

    const calculateItemTotals = (quantity: number, netPrice: number) => {
        const subtotal = netPrice * quantity;
        const vat = subtotal * 0.19;
        const totalPrice = subtotal + vat;
        return { vat, totalPrice };
    };

    const handleAddItemFromSearch = (product: InventoryProduct) => {
        const netPrice = product.cost;
        const quantity = 1;
        const { vat, totalPrice } = calculateItemTotals(quantity, netPrice);

        const newItem: PurchaseInvoiceItem = {
            id: `item-${Date.now()}`,
            sku: product.sku,
            productName: product.name,
            type: product.type, // IMPORTANT: Ensure existing product type is carried over
            marca: '', 
            model: '',
            color: '',
            quantity: quantity,
            netPrice: netPrice,
            vat: vat,
            totalPrice: totalPrice,
            imageUrl: product.imageUrl,
        };
        setItems(prev => [...prev, newItem]);
        setItemSearch('');
        setIsSearchFocused(false);
        setPrintSkuData({ sku: product.sku, name: product.name, quantity: 1 });
    };
    
    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        // Find product in filtered supplier list first
        const product = supplierProducts.find(p => p.sku === decodedText);
        
        if (product) {
            handleAddItemFromSearch(product);
            setIsScannerOpen(false);
        } else {
             // Check global inventory for better error context
             const globalProduct = inventory.find(p => p.sku === decodedText);
             if (globalProduct) {
                 setScanError(`El producto existe pero es de "${globalProduct.supplier}", no del proveedor seleccionado.`);
             } else {
                 setScanError(`Producto con SKU "${decodedText}" no encontrado.`);
             }
        }
    };
    
    const handleOpenNewTypeModal = () => {
        setNewTypeName('');
        setIsTypeModalOpen(true);
    };

    const confirmCreateNewType = () => {
        if (newTypeName && newTypeName.trim()) {
            const trimmedType = newTypeName.trim();
            onAddProductType(trimmedType);
            setNewProduct(p => ({...p, productName: trimmedType}));
            setIsTypeModalOpen(false);
        } else {
            alert("Por favor, ingrese un nombre para el tipo de producto.");
        }
    };

    const handleAddNewProductItem = () => {
        if (!newProduct.sku || !newProduct.productName || newProduct.quantity <= 0 || newProduct.netPrice < 0) {
            alert("SKU, Nombre, Cantidad y Precio Neto son obligatorios para un nuevo producto.");
            return;
        }

        const { vat, totalPrice } = calculateItemTotals(newProduct.quantity, newProduct.netPrice);

        const fullProductName = `${newProduct.productName} ${newProduct.marca} ${newProduct.model} ${newProduct.color}`.trim();

        // NOTE: newProduct.productName currently holds the "Type" from the dropdown (e.g. 'Armazones').
        // We save this as the 'type' field in the Invoice Item to properly create the inventory product later.
        const newItem: PurchaseInvoiceItem = {
            id: `item-${Date.now()}`,
            ...newProduct,
            type: newProduct.productName, // Save the selected category as type
            productName: fullProductName, // Use full name for consistency in list and inventory name
            vat: vat,
            totalPrice: totalPrice,
        };
        setItems(prev => [...prev, newItem]);
        setIsAddingNewProduct(false);
        setPrintSkuData({ sku: newProduct.sku, name: fullProductName, quantity: newProduct.quantity });
        // Reset form but don't reset sku immediately, wait for useEffect when opening again
        setNewProduct({ sku: '', productName: 'Armazones', marca: '', model: '', color: '', quantity: 1, netPrice: 0 });
    };

    const handleItemChange = (itemId: string, field: keyof PurchaseInvoiceItem, value: string | number) => {
        setItems(prev => prev.map(item => {
            if (item.id === itemId) {
                // If quantity or price changes, recalculate totals immediately
                if (field === 'quantity' || field === 'netPrice') {
                    const newQty = field === 'quantity' ? Number(value) : item.quantity;
                    const newPrice = field === 'netPrice' ? Number(value) : item.netPrice;
                    
                    const { vat, totalPrice } = calculateItemTotals(newQty, newPrice);
                    
                    return {
                        ...item,
                        [field]: value,
                        vat: vat,
                        totalPrice: totalPrice
                    };
                }
                // For other fields, just update
                return { ...item, [field]: value };
            }
            return item;
        }));
    };

    const handleRemoveItem = (itemId: string) => {
        setItems(prev => prev.filter(item => item.id !== itemId));
    };

    const totalAmount = useMemo(() => {
        return items.reduce((sum, item) => sum + item.totalPrice, 0);
    }, [items]);

    const resetForm = () => {
        setSelectedSupplierId('');
        setInvoiceNumber('');
        setInvoiceDate(formatDateToString(new Date()));
        setItems([]);
        setItemSearch('');
    };

    const handleSave = () => {
        if (!selectedSupplierId || !invoiceNumber || items.length === 0) {
            alert('Por favor, complete Proveedor, N° de Factura y añada al menos un producto.');
            return;
        }

        const newInvoice: PurchaseInvoice = {
            id: `inv-${Date.now()}`,
            supplierId: selectedSupplierId,
            invoiceNumber,
            invoiceDate,
            items: items,
            totalAmount,
            paymentStatus: 'No Pagada',
            payments: [],
            branchId,
            tenantId,
        };

        onSaveInvoice(newInvoice);
        alert('Factura de compra guardada con éxito.');
        resetForm();
    };

    const handlePrintSku = () => {
        if (printSkuData) {
            printBarcode(printSkuData.sku, printSkuData.name, printSkuData.quantity);
            setPrintSkuData(null);
        }
    };

    const handleCancelPrint = () => {
        setPrintSkuData(null);
        alert("Para imprimir luego, diríjase a Inventario, Inventario Productos, busque el producto y presione sobre el SKU.");
    };
    
    return (
        <Card title="Registrar Factura de Compra (Productos)">
             <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className="block text-base font-medium text-gray-700 mb-1">Proveedor</label>
                        <select value={selectedSupplierId} onChange={e => setSelectedSupplierId(e.target.value)} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                            <option value="">Seleccione...</option>
                            {suppliers.filter(s => s.type !== 'Cristales' && s.type !== 'Lente Contacto').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                    </div>
                    <Input
                        label="Nº Factura"
                        value={invoiceNumber}
                        onChange={e => setInvoiceNumber(e.target.value.replace(/\D/g, ''))}
                        maxLength={15}
                        type="text"
                        inputMode="numeric"
                    />
                    <DatePickerInput label="Fecha Factura" selected={parseDateString(invoiceDate)} onChange={date => setInvoiceDate(formatDateToString(date))} />
                </div>

                <div className="pt-4 border-t">
                    <h3 className="text-lg font-semibold mb-2">Items de la Factura</h3>
                     {!isFormEnabled ? (
                        <p className="text-gray-500 text-sm mb-4">Complete los datos de cabecera para agregar items.</p>
                    ) : (
                        <div className="mb-4 space-y-4">
                            {/* Search Existing */}
                            <div className="relative" ref={searchRef}>
                                <div className="flex gap-2">
                                    <div className="flex-grow relative">
                                        <Input
                                            label="Buscar producto existente del proveedor"
                                            value={itemSearch}
                                            onChange={e => setItemSearch(e.target.value)}
                                            onFocus={() => setIsSearchFocused(true)}
                                            placeholder="Escriba SKU o nombre..."
                                            icon={<i className="fa-solid fa-search"></i>}
                                        />
                                        {isSearchFocused && searchResults.length > 0 && (
                                            <div className="absolute z-10 w-full bg-white border border-gray-300 rounded-md mt-1 shadow-lg max-h-60 overflow-y-auto">
                                                {searchResults.map(product => (
                                                    <div 
                                                        key={product.id} 
                                                        className="p-2 hover:bg-gray-100 cursor-pointer"
                                                        onClick={() => handleAddItemFromSearch(product)}
                                                    >
                                                        <p className="font-semibold">{product.name}</p>
                                                        <p className="text-xs text-gray-500">SKU: {product.sku} | Costo Actual: {formatCurrency(product.cost)}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-end pb-0.5">
                                        <Button 
                                            variant="secondary" 
                                            onClick={() => { setScanError(null); setIsScannerOpen(true); }}
                                            title="Escanear código de barras"
                                            className="h-[42px] !px-3"
                                        >
                                            <i className="fa-solid fa-barcode text-xl"></i>
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Add New Product Section */}
                            <div className="border rounded-md p-4 bg-gray-50">
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="font-medium text-gray-700">Agregar Nuevo Producto</h4>
                                    <button 
                                        onClick={() => setIsAddingNewProduct(!isAddingNewProduct)}
                                        className="text-xl font-semibold text-blue-600 hover:text-blue-800 border border-blue-200 rounded-md px-4 py-2 hover:bg-blue-50 transition-all"
                                    >
                                        {isAddingNewProduct ? 'Cancelar' : '+ Crear Nuevo Producto'}
                                    </button>
                                </div>
                                
                                {isAddingNewProduct && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end animate-fade-in">
                                        <Input 
                                            label="SKU (EAN-13 Automático)" 
                                            value={newProduct.sku} 
                                            onChange={e => setNewProduct({...newProduct, sku: e.target.value})} 
                                            readOnly 
                                            placeholder="Generando..."
                                            className="bg-gray-100"
                                        />
                                        <div>
                                            <label className="block text-sm font-medium text-gray-600 mb-1">Tipo</label>
                                            <select 
                                                value={newProduct.productName} 
                                                onChange={e => {
                                                    if(e.target.value === 'add_new') handleOpenNewTypeModal();
                                                    else setNewProduct({...newProduct, productName: e.target.value})
                                                }} 
                                                className="block w-full rounded-md border-gray-300 shadow-sm text-sm p-2"
                                            >
                                                {productTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                                <option value="add_new" style={{fontWeight: 'bold', color: themeColor}}>+ Nuevo Tipo</option>
                                            </select>
                                        </div>
                                        <Input label="Marca" value={newProduct.marca} onChange={e => setNewProduct({...newProduct, marca: e.target.value})} />
                                        <Input label="Modelo" value={newProduct.model} onChange={e => setNewProduct({...newProduct, model: e.target.value})} />
                                        <Input label="Color" value={newProduct.color} onChange={e => setNewProduct({...newProduct, color: e.target.value})} />
                                        <Input 
                                            label="Cantidad (CANT.)" 
                                            type="number" 
                                            value={String(newProduct.quantity)} 
                                            onChange={e => setNewProduct({...newProduct, quantity: parseInt(e.target.value) || 0})} 
                                            className="font-bold text-lg text-black bg-white"
                                        />
                                        <Input 
                                            label="Costo Unitario (COSTO U.)" 
                                            type="number" 
                                            value={String(newProduct.netPrice)} 
                                            onChange={e => setNewProduct({...newProduct, netPrice: parseFloat(e.target.value) || 0})} 
                                            className="font-bold text-lg text-black bg-white"
                                        />
                                        <Button 
                                            onClick={handleAddNewProductItem} 
                                            themeColor={themeColor} 
                                            className="text-xl px-6 py-3"
                                            disabled={!isNewProductValid}
                                        >
                                            + Crear Nuevo Producto
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {items.length > 0 && (
                        <div className="overflow-x-auto border rounded-lg">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-100 text-gray-700 uppercase text-xs">
                                    <tr>
                                        <th className="px-4 py-3">SKU</th>
                                        <th className="px-4 py-3">Producto (Tipo)</th>
                                        <th className="px-4 py-3">Detalle (Marca/Modelo)</th>
                                        <th className="px-4 py-3 text-center">Cant.</th>
                                        <th className="px-4 py-3 text-right">Costo U.</th>
                                        <th className="px-4 py-3 text-right">Total Neto</th>
                                        <th className="px-4 py-3 text-right">IVA</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {items.map(item => {
                                        const subtotal = item.netPrice * item.quantity;
                                        return (
                                        <tr key={item.id}>
                                            <td className="px-4 py-2 font-mono text-xs font-bold text-gray-900">{item.sku}</td>
                                            <td className="px-4 py-2 font-medium text-gray-900">{item.productName}</td>
                                            <td className="px-4 py-2 text-gray-800">{item.marca} {item.model} {item.color}</td>
                                            <td className="px-4 py-2 text-center">
                                                <input 
                                                    type="number" 
                                                    className="w-16 p-1 border border-gray-400 rounded text-center text-black font-bold bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                                    value={item.quantity} 
                                                    onChange={e => handleItemChange(item.id, 'quantity', parseInt(e.target.value) || 0)} 
                                                />
                                            </td>
                                            <td className="px-4 py-2 text-right">
                                                <input 
                                                    type="number" 
                                                    className="w-24 p-1 border border-gray-400 rounded text-right text-black font-bold bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                                    value={item.netPrice} 
                                                    onChange={e => handleItemChange(item.id, 'netPrice', parseFloat(e.target.value) || 0)} 
                                                />
                                            </td>
                                            <td className="px-4 py-2 text-right font-medium text-gray-900">
                                                {formatCurrency(subtotal)}
                                            </td>
                                            <td className="px-4 py-2 text-right font-medium text-gray-900">
                                                {formatCurrency(item.vat)}
                                            </td>
                                            <td className="px-4 py-2 text-right font-bold text-gray-900">
                                                {formatCurrency(item.totalPrice)}
                                            </td>
                                            <td className="px-4 py-2 text-center">
                                                <button onClick={() => handleRemoveItem(item.id)} className="text-red-500 hover:text-red-700">
                                                    <i className="fa-solid fa-trash"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    )})}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="flex justify-end items-center gap-4 pt-4 border-t">
                        <div className="text-right mr-4">
                            <p className="text-sm font-medium text-gray-700">Neto: {formatCurrency(totalAmount / 1.19)}</p>
                            <p className="text-sm font-medium text-gray-700">IVA (19%): {formatCurrency(totalAmount - (totalAmount / 1.19))}</p>
                            <p className="text-xl font-bold text-gray-900">Total Factura: {formatCurrency(totalAmount)}</p>
                        </div>
                        <Button onClick={handleSave} size="lg" themeColor={themeColor} disabled={!isFormEnabled || items.length === 0}>
                            Guardar Factura
                        </Button>
                    </div>
                </div>
            </div>
            <Modal isOpen={isTypeModalOpen} onClose={() => setIsTypeModalOpen(false)} title="Nuevo Tipo de Producto" footer={
                <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={() => setIsTypeModalOpen(false)}>Cancelar</Button>
                    <Button onClick={confirmCreateNewType} themeColor={themeColor}>Crear</Button>
                </div>
            }>
                <Input label="Nombre del Tipo" value={newTypeName} onChange={e => setNewTypeName(e.target.value)} placeholder="Ej: Estuches, Cadenas..." />
            </Modal>
            <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Producto">
                <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
            </Modal>
            
            <Modal 
                isOpen={!!printSkuData} 
                onClose={handleCancelPrint} 
                title="Imprimir Código de Producto" 
                icon={<i className="fa-solid fa-print"></i>}
                footer={
                    <div className="flex justify-center gap-4 w-full">
                        <Button variant="secondary" onClick={handleCancelPrint}>Imprimir Luego</Button>
                        <Button onClick={handlePrintSku} themeColor={themeColor}>Imprimir Ahora</Button>
                    </div>
                }
            >
                <div className="flex flex-col items-center space-y-4">
                    <p className="text-center">¿Desea imprimir la etiqueta del código de barras para <br/><strong>{printSkuData?.name}</strong>?</p>
                    
                    {/* Barcode Render */}
                    <div className="border p-2 rounded bg-white">
                        <canvas ref={barcodeCanvasRef} className="max-w-full h-auto" />
                    </div>

                    {printSkuData?.quantity && printSkuData.quantity > 1 && (
                        <p className="text-blue-600 font-semibold bg-blue-50 p-2 rounded-md text-sm">
                            <i className="fa-solid fa-copy mr-2"></i>
                            Se imprimirán <strong>{printSkuData.quantity}</strong> etiquetas (igual a la cantidad ingresada).
                        </p>
                    )}
                </div>
            </Modal>
        </Card>
    );
};

const InvoiceSummary = ({ invoices, onUpdatePayment, themeColor }: { invoices: PurchaseInvoice[], onUpdatePayment: (id: string, payments: InvoicePayment[]) => void, themeColor: string }) => {
    const [selectedPaymentInvoice, setSelectedPaymentInvoice] = useState<PurchaseInvoice | null>(null);
    const [selectedDetailInvoice, setSelectedDetailInvoice] = useState<PurchaseInvoice | null>(null);

    const handleRegisterPayment = (payment: InvoicePayment) => {
        if (selectedPaymentInvoice) {
            const updatedPayments = [...selectedPaymentInvoice.payments, payment];
            onUpdatePayment(selectedPaymentInvoice.id, updatedPayments);
        }
    };

    return (
        <div className="mt-6 border-t pt-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Facturas de Compra</h3>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-600">
                    <thead className="bg-gray-200 text-gray-800 font-bold uppercase text-sm">
                        <tr>
                            <th className="px-4 py-3">Nº Factura</th>
                            <th className="px-4 py-3">Fecha</th>
                            <th className="px-4 py-3 text-right">Monto Total</th>
                            <th className="px-4 py-3 text-center">Estado</th>
                            <th className="px-4 py-3 text-center">Pagado</th>
                            <th className="px-4 py-3 text-center">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {invoices.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="text-center py-4">No hay facturas registradas para este proveedor.</td>
                            </tr>
                        ) : (
                            invoices.map(invoice => {
                                const paidAmount = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
                                const isPaid = paidAmount >= invoice.totalAmount;
                                return (
                                    <tr key={invoice.id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-medium">{invoice.invoiceNumber}</td>
                                        <td className="px-4 py-3">{invoice.invoiceDate}</td>
                                        <td className="px-4 py-3 text-right">{formatCurrency(invoice.totalAmount)}</td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${isPaid ? 'bg-green-100 text-green-800' : paidAmount > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                                {isPaid ? 'Pagada' : paidAmount > 0 ? 'Parcial' : 'Pendiente'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center text-gray-800 text-gray-800">{formatCurrency(paidAmount)}</td>
                                        <td className="px-4 py-3 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button 
                                                    className={`hover:text-blue-800 ${isPaid ? 'text-gray-400 cursor-not-allowed' : 'text-blue-600'}`} 
                                                    title={isPaid ? "Pagado" : "Registrar Pago"}
                                                    onClick={() => !isPaid && setSelectedPaymentInvoice(invoice)}
                                                    disabled={isPaid}
                                                >
                                                    <i className="fa-solid fa-money-bill"></i>
                                                </button>
                                                <button 
                                                    className="text-gray-600 hover:text-gray-800" 
                                                    title="Ver Detalle"
                                                    onClick={() => setSelectedDetailInvoice(invoice)}
                                                >
                                                    <i className="fa-solid fa-eye"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {selectedPaymentInvoice && (
                <PaymentRegistrationModal 
                    isOpen={!!selectedPaymentInvoice} 
                    onClose={() => setSelectedPaymentInvoice(null)} 
                    invoice={selectedPaymentInvoice}
                    onRegisterPayment={handleRegisterPayment}
                    themeColor={themeColor}
                />
            )}

            {selectedDetailInvoice && (
                <InvoiceDetailModal 
                    isOpen={!!selectedDetailInvoice} 
                    onClose={() => setSelectedDetailInvoice(null)} 
                    invoice={selectedDetailInvoice}
                    themeColor={themeColor}
                />
            )}
        </div>
    );
};

const SupplierDetail: React.FC<{ 
    supplier: Supplier; 
    onBack: () => void;
    onEdit: () => void; 
    onDelete: () => void;
    invoices: PurchaseInvoice[];
    onUpdatePayment: (id: string, payments: InvoicePayment[]) => void;
    themeColor: string;
}> = ({ supplier, onBack, onEdit, onDelete, invoices, onUpdatePayment, themeColor }) => {
    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-gray-800">{supplier.name}</h2>
                <Button onClick={onBack} variant="secondary">
                    <i className="fa-solid fa-arrow-left mr-2"></i> Volver a la lista
                </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card title="Información de Contacto">
                    <div className="space-y-3 text-sm">
                        <p><span className="font-bold text-gray-600">RUT:</span> {supplier.rut}</p>
                        <p><span className="font-bold text-gray-600">Contacto:</span> {supplier.contactPerson}</p>
                        <p><span className="font-bold text-gray-600">Email:</span> {supplier.email}</p>
                        <p><span className="font-bold text-gray-600">Teléfono:</span> {supplier.landline} / {supplier.mobile}</p>
                        <p><span className="font-bold text-gray-600">Dirección:</span> {supplier.address}</p>
                        <p><span className="font-bold text-gray-600">Sitio Web:</span> {supplier.website}</p>
                    </div>
                </Card>
                <Card title="Datos Financieros y Adicionales">
                    <div className="space-y-3 text-sm">
                        <p><span className="font-bold text-gray-600">Banco:</span> {supplier.bankName}</p>
                        <p><span className="font-bold text-gray-600">Tipo Cuenta:</span> {supplier.bankAccountType}</p>
                        <p><span className="font-bold text-gray-600">Nº Cuenta:</span> {supplier.bankAccountNumber}</p>
                        <p><span className="font-bold text-gray-600">Tipo Proveedor:</span> {supplier.type}</p>
                        <div className="mt-4 pt-4 border-t">
                            <p className="font-bold text-gray-600 mb-1">Observaciones:</p>
                            <p className="text-gray-500 italic">{supplier.observations || 'Sin observaciones.'}</p>
                        </div>
                    </div>
                </Card>
            </div>
            
            <div className="flex gap-3">
                <Button onClick={onEdit} themeColor={themeColor} className="flex-1">
                    <i className="fa-solid fa-pencil mr-2"></i> Editar Proveedor
                </Button>
                <Button onClick={onDelete} variant="danger" className="flex-1">
                    <i className="fa-solid fa-trash mr-2"></i> Eliminar Proveedor
                </Button>
            </div>

            <Card>
                <InvoiceSummary 
                    invoices={invoices} 
                    onUpdatePayment={onUpdatePayment} 
                    themeColor={themeColor}
                />
            </Card>
        </div>
    );
};

const SupplierManager: React.FC<SupplierManagerProps> = ({ suppliers, setSuppliers, purchaseInvoices, onUpdateInvoicePayment, themeColor, onOpenSupplierModal }) => {
    const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [supplierToDelete, setSupplierToDelete] = useState<string | null>(null);

    const filteredSuppliers = useMemo(() => {
        if (!searchTerm) return suppliers;
        const lowerTerm = searchTerm.toLowerCase();
        return suppliers.filter(s => 
            s.name.toLowerCase().includes(lowerTerm) || 
            s.rut.includes(lowerTerm) ||
            s.type.toLowerCase().includes(lowerTerm)
        );
    }, [suppliers, searchTerm]);

    const supplierInvoices = useMemo(() => {
        if (!selectedSupplier) return [];
        return purchaseInvoices.filter(inv => inv.supplierId === selectedSupplier.id);
    }, [selectedSupplier, purchaseInvoices]);

    const handleDelete = () => {
        if (supplierToDelete) {
            setSuppliers(prev => prev.filter(s => s.id !== supplierToDelete));
            setSupplierToDelete(null);
            if (selectedSupplier?.id === supplierToDelete) {
                setSelectedSupplier(null);
            }
        }
    };

    if (selectedSupplier) {
        return (
            <SupplierDetail 
                supplier={selectedSupplier}
                onBack={() => setSelectedSupplier(null)}
                onEdit={() => onOpenSupplierModal(selectedSupplier)}
                onDelete={() => setSupplierToDelete(selectedSupplier.id)}
                invoices={supplierInvoices}
                onUpdatePayment={onUpdateInvoicePayment}
                themeColor={themeColor}
            />
        );
    }

    return (
        <Card title="Gestión de Proveedores" actions={
            <Button onClick={() => onOpenSupplierModal(null)} themeColor={themeColor}>
                <i className="fa-solid fa-plus mr-2"></i>Nuevo Proveedor
            </Button>
        }>
            <div className="mb-4">
                <Input 
                    label="Buscar Proveedor" 
                    placeholder="Nombre, RUT o Tipo..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)}
                    icon={<i className="fa-solid fa-search"></i>}
                />
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-base text-left text-gray-600">
                    <thead className="text-base text-gray-700 uppercase bg-gray-50">
                        <tr>
                            <th className="px-6 py-3">Nombre / Razón Social</th>
                            <th className="px-6 py-3">RUT</th>
                            <th className="px-6 py-3">Contacto</th>
                            <th className="px-6 py-3">Teléfono</th>
                            <th className="px-6 py-3">Tipo</th>
                            <th className="px-6 py-3">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredSuppliers.map(supplier => (
                            <tr key={supplier.id} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-6 py-4 font-medium text-gray-900">{supplier.name}</td>
                                <td className="px-6 py-4 font-mono">{supplier.rut}</td>
                                <td className="px-6 py-4">{supplier.contactPerson}</td>
                                <td className="px-6 py-4">{supplier.mobile || supplier.landline}</td>
                                <td className="px-6 py-4">
                                    <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded">{supplier.type}</span>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex space-x-2">
                                        <Button variant="ghost" size="sm" onClick={() => setSelectedSupplier(supplier)} themeColor={themeColor} title="Ver Detalles">
                                            <i className="fa-solid fa-eye"></i>
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => onOpenSupplierModal(supplier)} themeColor={themeColor} title="Editar">
                                            <i className="fa-solid fa-pencil"></i>
                                        </Button>
                                        <Button variant="danger-ghost" size="sm" onClick={() => setSupplierToDelete(supplier.id)} title="Eliminar">
                                            <i className="fa-solid fa-trash"></i>
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {filteredSuppliers.length === 0 && (
                            <tr>
                                <td colSpan={6} className="text-center py-8 text-gray-500">No se encontraron proveedores.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            <ConfirmModal 
                isOpen={!!supplierToDelete}
                onClose={() => setSupplierToDelete(null)}
                onConfirm={handleDelete}
                title="Eliminar Proveedor"
                message="¿Está seguro de que desea eliminar este proveedor? Se perderá el acceso a su historial de facturas desde esta vista."
            />
        </Card>
    );
};

export default SupplierManager;
