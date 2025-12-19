
import React, { useState, useMemo, useEffect, useRef } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { InventoryProduct, Supplier, ProductSource, Promotion } from '../types';
import { formatCurrency } from '../utils/formatter';
import ExcelImportModal from '../components/modals/ExcelImportModal';
import LensGridManager from './inventory/LensGridManager';
// Fix: Corrected import to use a named import as ContactLensGridManager is not a default export.
import { ContactLensGridManager } from './inventory/ContactLensGridManager';
import type { InventoryData, ColorInfo, LensFilters, ContactLensFilters } from './inventory/types';
import PromotionsManager from '../components/inventory/PromotionsManager';
import Modal from '../components/ui/Modal';
import { printBarcode } from '../utils/print';
import JsBarcode from 'jsbarcode';

// --- Sub-component for General Inventory Tab ---
const GeneralInventory: React.FC<{ 
    inventory: InventoryProduct[]; 
    themeColor: string; 
    setInventory: React.Dispatch<React.SetStateAction<InventoryProduct[]>>;
    promotions: Promotion[];
}> = ({ inventory, themeColor, setInventory, promotions }) => {
    const [searchTerm, setSearchTerm] = useState('');
    
    // This state holds the string value of the input being edited to prevent cursor jumping and validation issues during typing
    const [editingValue, setEditingValue] = useState<{id: string; field: 'price' | 'markup'; value: string} | null>(null);
    const [expirationErrors, setExpirationErrors] = useState<Record<string, string>>({});
    
    // Print Modal State
    const [skuToPrint, setSkuToPrint] = useState<{sku: string, name: string, stock: number} | null>(null);
    const [printQuantity, setPrintQuantity] = useState<number>(1);
    const barcodeCanvasRef = useRef<HTMLCanvasElement>(null);

    const generalProducts = useMemo(() => 
        inventory.filter(p => p.type !== 'Lentes' && p.type !== 'Lentes de Contacto'), 
    [inventory]);

    const filteredProducts = useMemo(() => {
        if (!searchTerm) return generalProducts;
        return generalProducts.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase()));
    }, [generalProducts, searchTerm]);
    
    // Generate barcode preview when modal opens
    useEffect(() => {
        if (skuToPrint && barcodeCanvasRef.current) {
            const isEAN13 = /^\d{13}$/.test(skuToPrint.sku);
            const format = isEAN13 ? "EAN13" : "CODE128";
            
            try {
                JsBarcode(barcodeCanvasRef.current, skuToPrint.sku, {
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
    }, [skuToPrint]);

    const handlePromotionChange = (productId: string, promotionId: string) => {
        setInventory(prev => prev.map(p => 
            p.id === productId ? { ...p, promotionId: promotionId || undefined } : p
        ));
    };

    const handleFieldChange = (productId: string, field: 'price' | 'markup', value: string) => {
        setEditingValue({ id: productId, field, value });

        const numericValue = parseFloat(value);
        if (isNaN(numericValue) && value.trim() !== '' && value.trim() !== '-') return; // Allow typing numbers but not invalid characters

        setInventory(prevInventory => 
            prevInventory.map(p => {
                if (p.id === productId && typeof p.price === 'number') {
                    if (isNaN(numericValue)) { // Handles case where user clears the input
                        return p; // Don't update with NaN, wait for blur or valid number
                    }
                    const updatedProduct = { ...p };
                    if (field === 'markup' && p.cost > 0) {
                        updatedProduct.price = p.cost * (1 + numericValue / 100);
                    } else if (field === 'price') {
                        updatedProduct.price = numericValue;
                    }
                    return updatedProduct;
                }
                return p;
            })
        );
    };

    const handleBlur = () => {
        setEditingValue(null); // Clear editing state on blur, which commits the calculated value from state
    };

    const handleCriticalStockChange = (productId: string, value: string) => {
        const numericValue = parseInt(value, 10);
        if (isNaN(numericValue) && value !== '') return;

        setInventory(prev => 
            prev.map(p => 
                p.id === productId 
                    ? { ...p, criticalStock: isNaN(numericValue) ? undefined : Math.max(0, numericValue) } 
                    : p
            )
        );
    };

    const handleExpirationChange = (productId: string, value: string) => {
        // Update inventory state first
        setInventory(prev => 
            prev.map(p => 
                p.id === productId 
                    ? { ...p, expirationDate: value } 
                    : p
            )
        );

        if (!value) {
            setExpirationErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[productId];
                return newErrors;
            });
            return;
        }

        // Parse dates for comparison
        const [y, m, d] = value.split('-').map(Number);
        const selectedDate = new Date(y, m - 1, d); // Local date
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        // Calculate boundaries
        const minDate = new Date(today);
        minDate.setMonth(today.getMonth() + 3);

        const maxDate = new Date(today);
        maxDate.setFullYear(today.getFullYear() + 3);

        let error = "";
        if (selectedDate < minDate) {
            error = "Fecha ingresada no puede ser menor a tres meses";
        } else if (selectedDate > maxDate) {
            error = "Fecha ingresada no puede ser mayor a tres años";
        }

        setExpirationErrors(prev => {
            const newErrors = { ...prev };
            if (error) {
                newErrors[productId] = error;
            } else {
                delete newErrors[productId];
            }
            return newErrors;
        });
    };

    const handlePurchaseDateChange = (productId: string, value: string) => {
        setInventory(prev => 
            prev.map(p => 
                p.id === productId 
                    ? { ...p, purchaseDate: value } 
                    : p
            )
        );
    };

    const confirmPrintSku = () => {
        if (skuToPrint) {
            // Use the edited quantity
            const qty = printQuantity > 0 ? printQuantity : 1;
            printBarcode(skuToPrint.sku, skuToPrint.name, qty);
            setSkuToPrint(null);
        }
    };

    return (
        <div className="space-y-4">
            <Input 
                label="Buscar Productos" 
                placeholder="Buscar por nombre o SKU..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
            />
            <div className="overflow-x-auto">
                <table className="w-full text-base text-left text-gray-600">
                    <thead className="text-base text-gray-700 uppercase bg-gray-50">
                        <tr>
                            <th scope="col" className="px-6 py-3">SKU</th>
                            <th scope="col" className="px-6 py-3">Nombre</th>
                            <th scope="col" className="px-6 py-3">Tipo</th>
                            <th scope="col" className="px-6 py-3">Proveedor</th>
                            <th scope="col" className="px-4 py-3 text-center">Fecha Compra</th>
                            <th scope="col" className="px-6 py-3">Promoción</th>
                            <th scope="col" className="px-4 py-3 text-center">Fecha de Caducidad</th>
                            <th scope="col" className="px-6 py-3 text-center">Stock</th>
                            <th scope="col" className="px-4 py-3 text-center">Stock Crítico</th>
                            <th scope="col" className="px-6 py-3 text-right">Precio Neto</th>
                            <th scope="col" className="px-4 py-3 text-center" style={{width: '150px'}}>Markup (%)</th>
                            <th scope="col" className="px-4 py-3 text-right" style={{width: '150px'}}>Precio Venta</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredProducts.map(item => {
                            const stockClass = item.stock === 0
                                ? 'bg-red-100 text-red-800'
                                : item.criticalStock !== undefined && item.stock <= item.criticalStock
                                    ? 'bg-yellow-100 text-yellow-800'
                                    : 'bg-green-100 text-green-800';
                            
                            const isEditingPrice = editingValue?.id === item.id && editingValue?.field === 'price';
                            const isEditingMarkup = editingValue?.id === item.id && editingValue?.field === 'markup';

                            const markup = item.cost > 0 && typeof item.price === 'number'
                                ? (((item.price / item.cost) - 1) * 100)
                                : 0;
                            
                            const isLiquid = item.type === 'Liquido Lente Contacto';
                            const error = expirationErrors[item.id];

                            return (
                                <tr key={item.id} className="bg-white border-b hover:bg-gray-50">
                                    <td 
                                        className="px-6 py-4 font-mono text-blue-600 cursor-pointer hover:underline"
                                        onClick={() => {
                                            setSkuToPrint({sku: item.sku, name: item.name, stock: item.stock});
                                            setPrintQuantity(item.stock > 0 ? item.stock : 1);
                                        }}
                                        title="Click para imprimir código"
                                    >
                                        {item.sku}
                                    </td>
                                    <td className="px-6 py-4 font-medium">{item.name}</td>
                                    <td className="px-6 py-4">{item.type}</td>
                                    <td className="px-6 py-4 font-medium text-gray-700">{item.supplier}</td>
                                    <td className="px-4 py-2" style={{ minWidth: '140px' }}>
                                        <input 
                                            type="date"
                                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm transition px-2 py-1 bg-white focus:border-blue-500 focus:ring-blue-500"
                                            value={item.purchaseDate || ''}
                                            onChange={(e) => handlePurchaseDateChange(item.id, e.target.value)}
                                        />
                                    </td>
                                    <td className="px-6 py-4" style={{minWidth: '180px'}}>
                                        {item.type === 'Armazones' ? (
                                            <select
                                                value={item.promotionId || ''}
                                                onChange={(e) => handlePromotionChange(item.id, e.target.value)}
                                                className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm transition bg-white py-2"
                                            >
                                                <option value="">Sin Promoción</option>
                                                {promotions.map(promo => (
                                                    <option key={promo.id} value={promo.id}>{promo.name}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <span className="text-gray-400">N/A</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-2" style={{ minWidth: '200px' }}>
                                        <input 
                                            type="date"
                                            className={`block w-full rounded-md shadow-sm sm:text-sm transition px-2 py-1 ${!isLiquid ? 'bg-gray-100 text-gray-400 cursor-not-allowed border-gray-200' : error ? 'bg-white border-red-500 focus:border-red-500 focus:ring-red-500' : 'bg-white border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`}
                                            disabled={!isLiquid}
                                            value={item.expirationDate || ''}
                                            onChange={(e) => handleExpirationChange(item.id, e.target.value)}
                                        />
                                        {error && (
                                            <p className="text-xs text-red-600 mt-1 font-medium">
                                                <i className="fa-solid fa-triangle-exclamation mr-1"></i>{error}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                         <span className={`px-2 py-1 rounded-full text-sm font-semibold ${stockClass}`}>{item.stock}</span>
                                    </td>
                                    <td className="px-4 py-2">
                                        <Input
                                            type="number"
                                            value={item.criticalStock ?? ''}
                                            onChange={(e) => handleCriticalStockChange(item.id, e.target.value)}
                                            className="w-20 text-center !py-1"
                                            containerClassName="w-20 mx-auto"
                                            min="0"
                                        />
                                    </td>
                                    <td className="px-6 py-4 font-semibold text-right">{formatCurrency(item.cost)}</td>
                                    <td className="px-4 py-2">
                                        <Input
                                            type="number"
                                            value={isEditingMarkup ? editingValue.value : markup.toFixed(2)}
                                            onChange={(e) => handleFieldChange(item.id, 'markup', e.target.value)}
                                            onBlur={handleBlur}
                                            className="w-24 text-center !py-1"
                                            containerClassName="w-24 mx-auto"
                                            disabled={item.cost <= 0}
                                        />
                                    </td>
                                    <td className="px-4 py-2">
                                        {typeof item.price === 'number' ? (
                                            <Input
                                                type="number"
                                                value={isEditingPrice ? editingValue.value : item.price.toFixed(0)}
                                                onChange={(e) => handleFieldChange(item.id, 'price', e.target.value)}
                                                onBlur={handleBlur}
                                                className="w-28 text-right !py-1"
                                                containerClassName="w-28 ml-auto"
                                            />
                                        ) : (
                                            <span className="text-right block w-28 ml-auto">Variable</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                         {filteredProducts.length === 0 && (
                            <tr>
                                <td colSpan={12} className="text-center py-10 text-gray-500">No se encontraron productos generales.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            <Modal 
                isOpen={!!skuToPrint} 
                onClose={() => setSkuToPrint(null)} 
                title="Imprimir Código" 
                icon={<i className="fa-solid fa-print"></i>}
                footer={
                    <div className="flex justify-center gap-4 w-full">
                        <Button variant="secondary" onClick={() => setSkuToPrint(null)}>Cancelar</Button>
                        <Button onClick={confirmPrintSku} themeColor={themeColor}>
                            <i className="fa-solid fa-print mr-2"></i>Imprimir
                        </Button>
                    </div>
                }
            >
                <div className="flex flex-col items-center space-y-4">
                    <p className="text-center text-gray-700">
                        Código de Barras para: <br/>
                        <span className="font-bold text-lg">{skuToPrint?.name}</span>
                    </p>
                    
                    {/* Barcode Render */}
                    <div className="border p-2 rounded bg-white">
                        <canvas ref={barcodeCanvasRef} className="max-w-full h-auto" />
                    </div>
                    
                    <div className="w-full max-w-xs">
                        <Input
                            label="Cantidad a Imprimir"
                            type="number"
                            value={printQuantity}
                            onChange={(e) => setPrintQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                            min="1"
                            className="text-center text-lg font-bold"
                        />
                        <p className="text-xs text-gray-500 mt-1 text-center">
                            Stock Actual: {skuToPrint?.stock || 0}
                        </p>
                    </div>
                </div>
            </Modal>
        </div>
    );
};


// --- Main Inventory Page Component ---
interface InventoryProps {
    inventory: InventoryProduct[];
    setInventory: React.Dispatch<React.SetStateAction<InventoryProduct[]>>;
    suppliers: Supplier[];
    setSuppliers: React.Dispatch<React.SetStateAction<Supplier[]>>;
    themeColor: string;
    branchId: string;
    onImport: (products: Omit<InventoryProduct, 'id' | 'branchId'>[], source: ProductSource, branchId: string) => void;
    gridInventoryData: InventoryData;
    setGridInventoryData: React.Dispatch<React.SetStateAction<InventoryData>>;
    gridColors: ColorInfo[];
    setGridColors: React.Dispatch<React.SetStateAction<ColorInfo[]>>;
    gridFilterOptions: Record<keyof LensFilters, string[]>;
    setGridFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof LensFilters, string[]>>>;
    gridLastFilters: LensFilters;
    setGridLastFilters: React.Dispatch<React.SetStateAction<LensFilters>>;
    contactLensGridData: InventoryData;
    setContactLensGridData: React.Dispatch<React.SetStateAction<InventoryData>>;
    contactLensFilterOptions: Record<keyof ContactLensFilters, string[]>;
    setContactLensFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof ContactLensFilters, string[]>>>;
    contactLensLastFilters: ContactLensFilters;
    setContactLensLastFilters: React.Dispatch<React.SetStateAction<ContactLensFilters>>;
    promotions: Promotion[];
    setPromotions: React.Dispatch<React.SetStateAction<Promotion[]>>;
}

const Inventory: React.FC<InventoryProps> = (props) => {
  const [activeTab, setActiveTab] = useState<'lenses' | 'contactLenses' | 'general' | 'promotions'>('lenses');
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  return (
    <>
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div className="bg-white rounded-lg shadow-sm p-2">
                    <nav className="flex space-x-1 flex-wrap">
                        <button
                            onClick={() => setActiveTab('lenses')}
                            className={`px-4 py-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'lenses' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                            style={activeTab === 'lenses' ? { backgroundColor: props.themeColor } : {}}
                        >
                            <i className="fa-solid fa-grip mr-2"></i>Stock de Cristales
                        </button>
                        <button
                            onClick={() => setActiveTab('contactLenses')}
                            className={`px-4 py-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'contactLenses' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                            style={activeTab === 'contactLenses' ? { backgroundColor: props.themeColor } : {}}
                        >
                            <i className="fa-solid fa-eye mr-2"></i>Lentes de Contacto
                        </button>
                        <button
                            onClick={() => setActiveTab('general')}
                            className={`px-4 py-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'general' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                            style={activeTab === 'general' ? { backgroundColor: props.themeColor } : {}}
                        >
                            <i className="fa-solid fa-boxes-stacked mr-2"></i>Inventario Productos
                        </button>
                         <button
                            onClick={() => setActiveTab('promotions')}
                            className={`px-4 py-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'promotions' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                            style={activeTab === 'promotions' ? { backgroundColor: props.themeColor } : {}}
                        >
                            <i className="fa-solid fa-tags mr-2"></i>Promociones
                        </button>
                    </nav>
                </div>
                {activeTab === 'general' && (
                    <Button onClick={() => setIsImportModalOpen(true)} themeColor={props.themeColor}>
                        <i className="fa-solid fa-file-import mr-2"></i>Importar desde CSV
                    </Button>
                )}
            </div>

            {activeTab === 'promotions' && (
                <div className="animate-fade-in">
                    <PromotionsManager
                        promotions={props.promotions}
                        setPromotions={props.setPromotions}
                        themeColor={props.themeColor}
                    />
                </div>
            )}

            {activeTab === 'lenses' && (
                <div className="animate-fade-in">
                    <p className="p-4 bg-blue-50 text-blue-800 rounded-lg border border-blue-200 mb-4">
                        <i className="fa-solid fa-circle-info mr-2"></i>
                        Gestión de inventario para <strong>cristales de stock</strong>. La gestión de lentes de contacto, armazones y otros se encuentra en sus respectivas pestañas.
                    </p>
                    <LensGridManager 
                        inventoryData={props.gridInventoryData}
                        setInventoryData={props.setGridInventoryData}
                        colors={props.gridColors}
                        setColors={props.setGridColors}
                        filterOptions={props.gridFilterOptions}
                        setFilterOptions={props.setGridFilterOptions}
                        filters={props.gridLastFilters}
                        setFilters={props.setGridLastFilters}
                        suppliers={props.suppliers.filter(s => s.type === 'Cristales')}
                    />
                </div>
            )}
            
            {activeTab === 'contactLenses' && (
                <div className="animate-fade-in">
                     <p className="p-4 bg-blue-50 text-blue-800 rounded-lg border border-blue-200 mb-4">
                        <i className="fa-solid fa-circle-info mr-2"></i>
                        Gestión de inventario para <strong>lentes de contacto de stock</strong>.
                    </p>
                    <ContactLensGridManager 
                        inventoryData={props.contactLensGridData}
                        setInventoryData={props.setContactLensGridData}
                        colors={props.gridColors}
                        setColors={props.setGridColors}
                        filterOptions={props.contactLensFilterOptions}
                        setFilterOptions={props.setContactLensFilterOptions}
                        filters={props.contactLensLastFilters}
                        setFilters={props.setContactLensLastFilters}
                    />
                </div>
            )}

            {activeTab === 'general' && (
                 <div className="animate-fade-in">
                    <Card title="Inventario Productos (Armazones, Accesorios, etc.)">
                       <GeneralInventory 
                           inventory={props.inventory} 
                           themeColor={props.themeColor} 
                           setInventory={props.setInventory}
                           promotions={props.promotions}
                       />
                    </Card>
                </div>
            )}
        </div>
        <ExcelImportModal
            isOpen={isImportModalOpen}
            onClose={() => setIsImportModalOpen(false)}
            onImport={props.onImport}
            branchId={props.branchId}
            themeColor={props.themeColor}
        />
    </>
  );
};

export default Inventory;
