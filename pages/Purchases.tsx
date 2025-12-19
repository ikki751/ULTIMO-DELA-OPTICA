import React, { useState } from 'react';
import { PurchaseOrder, Supplier, InventoryProduct, PurchaseInvoice, InvoicePayment } from '../types';
import SupplierManager, { LensInvoiceManager, ContactLensInvoiceManager, ProductInvoiceForm } from '../components/purchases/SupplierManager';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { validateRUT, formatRUT } from '../utils/formatter';
import { InventoryData, ColorInfo, LensFilters, ContactLensFilters } from './inventory/types';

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

const emptySupplier: Omit<Supplier, 'id'> = { name: '', rut: '', address: '', landline: '', mobile: '', contactPerson: '', email: '', website: '', observations: '', bankName: '', bankAccountType: 'Cuenta Corriente', bankAccountNumber: '', type: 'Productos' };

const Purchases: React.FC<PurchasesProps> = (props) => {
    const [activeTab, setActiveTab] = useState<'suppliers' | 'products' | 'crystals' | 'contactLenses'>('suppliers');
    const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
    const [editingSupplier, setEditingSupplier] = useState<Partial<Supplier> | null>(null);
    const [supplierFormErrors, setSupplierFormErrors] = useState<{ rut?: string }>({});

    const handleOpenSupplierModal = (supplier: Supplier | null) => {
        setEditingSupplier(supplier ? { ...supplier } : { ...emptySupplier, id: `sup-${Date.now()}` });
        setSupplierFormErrors({});
        setIsSupplierModalOpen(true);
    };

    const handleSaveSupplier = () => {
        if (!editingSupplier || !editingSupplier.name || !editingSupplier.rut) {
            alert("Nombre y RUT son obligatorios.");
            return;
        }
        if (!validateRUT(editingSupplier.rut)) {
            setSupplierFormErrors({ rut: 'RUT inválido.' });
            return;
        }

        props.setSuppliers(prev => {
            const exists = prev.some(s => s.id === editingSupplier.id);
            if (exists) {
                return prev.map(s => s.id === editingSupplier.id ? editingSupplier as Supplier : s);
            }
            return [...prev, editingSupplier as Supplier];
        });
        setIsSupplierModalOpen(false);
    };

    const handleSupplierInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
         const { name, value } = e.target;
         setEditingSupplier(prev => prev ? { ...prev, [name]: value } : null);
         if(name === 'rut') setSupplierFormErrors(prev => ({...prev, rut: undefined}));
    };
    
     const handleSupplierRutBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        const formatted = formatRUT(e.target.value);
        setEditingSupplier(prev => prev ? { ...prev, rut: formatted } : null);
        if(formatted && !validateRUT(formatted)) {
             setSupplierFormErrors(prev => ({...prev, rut: 'RUT inválido.'}));
        }
    };

    const getTabClass = (tabName: string) => {
        return `whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
            activeTab === tabName
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`;
    };

    return (
        <>
            <div className="space-y-6">
                <div className="bg-white rounded-lg shadow-sm p-2">
                    <nav className="-mb-px flex space-x-6 overflow-x-auto" aria-label="Tabs">
                        <button onClick={() => setActiveTab('suppliers')} className={getTabClass('suppliers')}>
                            <i className="fa-solid fa-users mr-2"></i>Proveedores
                        </button>
                        <button onClick={() => setActiveTab('products')} className={getTabClass('products')}>
                            <i className="fa-solid fa-box-open mr-2"></i>Compra Productos
                        </button>
                         <button onClick={() => setActiveTab('crystals')} className={getTabClass('crystals')}>
                            <i className="fa-solid fa-glasses mr-2"></i>Compra Cristales
                        </button>
                         <button onClick={() => setActiveTab('contactLenses')} className={getTabClass('contactLenses')}>
                            <i className="fa-solid fa-eye mr-2"></i>Compra Lentes Contacto
                        </button>
                    </nav>
                </div>

                {activeTab === 'suppliers' && (
                    <SupplierManager 
                        {...props} 
                        onOpenSupplierModal={handleOpenSupplierModal} 
                    />
                )}

                {activeTab === 'products' && (
                     <ProductInvoiceForm {...props} />
                )}

                {activeTab === 'crystals' && (
                    <LensInvoiceManager 
                        {...props}
                        onOpenSupplierModal={handleOpenSupplierModal}
                    />
                )}

                 {activeTab === 'contactLenses' && (
                    <ContactLensInvoiceManager 
                        {...props}
                        onOpenSupplierModal={handleOpenSupplierModal}
                    />
                )}
            </div>
            
             {editingSupplier && (
                <Modal isOpen={isSupplierModalOpen} onClose={() => setIsSupplierModalOpen(false)} title={props.suppliers.some(s => s.id === editingSupplier.id) ? 'Editar Proveedor' : 'Nuevo Proveedor'} footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setIsSupplierModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveSupplier} themeColor={props.themeColor}>Guardar</Button>
                    </div>
                }>
                    <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input name="name" label="Nombre / Razón Social" value={editingSupplier.name || ''} onChange={handleSupplierInputChange} />
                            <Input name="rut" label="RUT" value={editingSupplier.rut || ''} onChange={handleSupplierInputChange} onBlur={handleSupplierRutBlur} error={supplierFormErrors.rut} />
                            <Input name="contactPerson" label="Persona de Contacto" value={editingSupplier.contactPerson || ''} onChange={handleSupplierInputChange} />
                            <Input name="email" label="Email Contacto" type="email" value={editingSupplier.email || ''} onChange={handleSupplierInputChange} />
                            <Input name="mobile" label="Celular" value={editingSupplier.mobile || ''} onChange={handleSupplierInputChange} />
                            <Input name="landline" label="Teléfono Fijo" value={editingSupplier.landline || ''} onChange={handleSupplierInputChange} />
                             <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Tipo de Proveedor</label>
                                <select name="type" value={editingSupplier.type} onChange={handleSupplierInputChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                                    <option value="Productos">Productos (Armazones, etc.)</option>
                                    <option value="Cristales">Cristales</option>
                                    <option value="Lente Contacto">Lentes de Contacto</option>
                                    <option value="Audífonos">Audífonos</option>
                                </select>
                            </div>
                             <Input name="website" label="Sitio Web" value={editingSupplier.website || ''} onChange={handleSupplierInputChange} />
                        </div>
                         <div className="pt-4 border-t">
                            <h4 className="font-semibold text-gray-700 mb-3">Datos Bancarios y Dirección</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input name="address" label="Dirección" value={editingSupplier.address || ''} onChange={handleSupplierInputChange} />
                                <Input name="bankName" label="Banco" value={editingSupplier.bankName || ''} onChange={handleSupplierInputChange} />
                                <div>
                                    <label className="block text-sm font-medium text-gray-600 mb-1">Tipo de Cuenta</label>
                                    <select name="bankAccountType" value={editingSupplier.bankAccountType} onChange={handleSupplierInputChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                                        <option>Cuenta Corriente</option>
                                        <option>Cuenta Vista</option>
                                        <option>Cuenta de Ahorro</option>
                                    </select>
                                </div>
                                <Input name="bankAccountNumber" label="Número de Cuenta" value={editingSupplier.bankAccountNumber || ''} onChange={handleSupplierInputChange} />
                            </div>
                        </div>
                        <div className="pt-2">
                            <label className="block text-sm font-medium text-gray-600 mb-1">Observaciones</label>
                            <textarea name="observations" value={editingSupplier.observations || ''} onChange={handleSupplierInputChange} rows={3} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3"></textarea>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
};

export default Purchases;