import React, { useMemo, useState } from 'react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import QrScanner from '../components/ui/QrScanner';
import { Customer, Sale, CartItem, Claim } from '../types';
import { startOfWeek, endOfWeek, isWithinInterval, parseISO, setYear, isSameDay, format, startOfToday } from 'date-fns';
import { es } from 'date-fns/locale';
import { getAge, formatDateToString, parseDateString } from '../utils/formatter';

interface PostSalesProps {
    customers: Customer[];
    onNavigate: (page: string, data?: any) => void;
    sales: Sale[];
    onAddClaim: (claims: Claim[]) => void;
}

interface ClaimItemState {
    [itemId: string]: {
        selected: boolean;
        reason: string;
    }
}

const PostSales: React.FC<PostSalesProps> = ({ customers, onNavigate, sales, onAddClaim }) => {
    const today = startOfToday();

    // --- Claims State ---
    const [claimSearchTerm, setClaimSearchTerm] = useState('');
    const [selectedSaleForClaim, setSelectedSaleForClaim] = useState<Sale | null>(null);
    const [claimItems, setClaimItems] = useState<ClaimItemState>({});
    
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);

    const birthdaysInWeek = useMemo(() => {
        // Current week (Monday to Sunday)
        const start = startOfWeek(today, { weekStartsOn: 1 }); // Monday
        const end = endOfWeek(today, { weekStartsOn: 1 }); // Sunday

        return customers.filter(customer => {
            if (!customer.birthDate) return false;
            try {
                const birthDate = parseISO(customer.birthDate);
                // Set the year of the birthdate to the current year to compare only month and day
                const birthdayThisYear = setYear(birthDate, today.getFullYear());
                
                // Check if date is within the week interval
                return isWithinInterval(birthdayThisYear, { start, end });
            } catch (e) {
                return false;
            }
        }).sort((a, b) => {
             // Sort by day of the week
             const dateA = setYear(parseISO(a.birthDate), today.getFullYear());
             const dateB = setYear(parseISO(b.birthDate), today.getFullYear());
             return dateA.getTime() - dateB.getTime();
        });
    }, [customers, today]);

    const handleSendEmail = (customer: Customer) => {
        if (!customer.email) return;
        
        const subject = encodeURIComponent("¡Feliz Cumpleaños de parte de Bono Ópticas!");
        const body = encodeURIComponent(
`Hola ${customer.name},

En este día tan especial queremos desearte un muy Feliz Cumpleaños.
Esperamos que tengas un excelente día junto a tus seres queridos.

Saludos cordiales,
El equipo de Bono Ópticas`
        );
        
        window.open(`mailto:${customer.email}?subject=${subject}&body=${body}`, '_blank');
    };

    // --- Claims Logic ---

    const isWarrantyValid = (dateString: string) => {
        const saleDate = parseDateString(dateString);
        if (!saleDate) return false;
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        sixMonthsAgo.setHours(0,0,0,0); // Normalize
        return saleDate >= sixMonthsAgo;
    };

    const filteredSalesForClaims = useMemo(() => {
        if (!claimSearchTerm.trim()) return [];
        const term = claimSearchTerm.toLowerCase().replace(/[.-]/g, '');
        
        return sales.filter(sale => {
            // 1. Warranty Check
            if (!isWarrantyValid(sale.date)) return false;

            // 2. Search Match
            const customer = customers.find(c => c.id === sale.customerId);
            const customerRut = customer?.rut.replace(/[.-]/g, '') || '';
            
            return (
                sale.id.toLowerCase().includes(term) || 
                sale.customerName.toLowerCase().includes(term) ||
                customerRut.includes(term)
            );
        }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5); // Limit results
    }, [sales, customers, claimSearchTerm]);

    const handleSelectSale = (sale: Sale) => {
        setSelectedSaleForClaim(sale);
        setClaimItems({}); // Reset selection
    };

    const handleClaimItemToggle = (itemId: string) => {
        setClaimItems((prev: ClaimItemState) => {
            const item = prev[itemId] || { selected: false, reason: '' };
            return {
                ...prev,
                [itemId]: {
                    selected: !item.selected,
                    reason: item.reason
                }
            };
        });
    };

    const handleClaimReasonChange = (itemId: string, text: string) => {
        if (text.length > 200) return;
        setClaimItems((prev: ClaimItemState) => {
            const item = prev[itemId] || { selected: false, reason: '' };
            return {
                ...prev,
                [itemId]: {
                    ...item,
                    reason: text
                }
            };
        });
    };

    const handleProcessClaim = () => {
        // Fix: Explicitly cast Object.entries result to match ClaimItemState
        const entries = Object.entries(claimItems) as [string, { selected: boolean; reason: string }][];
        const selectedItems = entries.filter(([_, val]) => val.selected);
        
        if (selectedItems.length === 0) {
            alert("Debe seleccionar al menos un producto para el reclamo.");
            return;
        }
        
        const missingReason = selectedItems.some(([_, val]) => !val.reason.trim());
        if (missingReason) {
            alert("Debe ingresar el motivo del reclamo para todos los productos seleccionados.");
            return;
        }

        if (!selectedSaleForClaim) return;

        const newClaims: Claim[] = selectedItems.map(([key, val]) => {
            // Extract original Item ID (remove _OD/_OI suffixes if present)
            let originalItemId = key;
            let suffix = '';
            if (key.endsWith('_OD')) {
                originalItemId = key.replace('_OD', '');
                suffix = ' (Ojo Derecho)';
            } else if (key.endsWith('_OI')) {
                originalItemId = key.replace('_OI', '');
                suffix = ' (Ojo Izquierdo)';
            }

            const item = selectedSaleForClaim.items.find(i => i.id === originalItemId);
            const productName = item ? `${item.name}${suffix}` : 'Producto Desconocido';
            const productDetails = item ? `SKU: ${item.sku}` : '';

            return {
                id: `claim-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                saleId: selectedSaleForClaim.id,
                customerName: selectedSaleForClaim.customerName,
                productName: productName,
                productDetails: productDetails,
                reason: val.reason,
                date: formatDateToString(new Date()),
                status: 'Pendiente'
            };
        });

        onAddClaim(newClaims);
        
        alert("Reclamo registrado exitosamente.");
        setSelectedSaleForClaim(null);
        setClaimSearchTerm('');
        setClaimItems({});
    };
    
    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        setClaimSearchTerm(decodedText);
        setIsScannerOpen(false);
    };

    const ClaimRow: React.FC<{ label: string, subLabel?: string, id: string }> = ({ label, subLabel, id }) => {
        const itemState = claimItems[id];
        const isSelected = itemState?.selected ?? false;
        
        return (
            <div className={`flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 border rounded-lg transition-colors ${isSelected ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'}`}>
                <div className="flex items-center gap-3 flex-1">
                    <input 
                        type="checkbox" 
                        checked={isSelected} 
                        onChange={() => handleClaimItemToggle(id)}
                        className="h-5 w-5 rounded border-gray-300 text-red-600 focus:ring-red-500 cursor-pointer"
                    />
                    <div>
                        <p className={`font-medium ${isSelected ? 'text-red-800' : 'text-gray-700'}`}>{label}</p>
                        {subLabel && <p className="text-xs text-gray-500">{subLabel}</p>}
                    </div>
                </div>
                <div className="w-full sm:w-1/2">
                    <textarea
                        placeholder="Motivo del reclamo (max 200 caracteres)..."
                        value={itemState?.reason || ''}
                        onChange={(e) => handleClaimReasonChange(id, e.target.value)}
                        disabled={!isSelected}
                        maxLength={200}
                        rows={2}
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm disabled:bg-gray-100 disabled:text-gray-400 focus:border-red-500 focus:ring-red-500"
                    />
                    <p className="text-[10px] text-right text-gray-400 mt-1">
                        {(itemState?.reason || '').length}/200
                    </p>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <h1 className="text-3xl font-bold text-gray-800">Post Venta y Fidelización</h1>
            
            {/* === GESTIÓN DE RECLAMOS === */}
            <Card title="Gestión de Reclamos y Garantías">
                <div className="mb-6">
                    <div className="max-w-xl relative">
                        <Input 
                            label="Buscar Venta (Últimos 6 meses)" 
                            placeholder="Buscar por N° de Orden, Cliente o RUT..." 
                            value={claimSearchTerm}
                            onChange={(e) => setClaimSearchTerm(e.target.value)}
                            icon={<i className="fa-solid fa-search"></i>}
                            containerClassName="pr-12"
                        />
                        <Button 
                            variant="ghost" 
                            className="!absolute right-0 bottom-0 !px-3 !py-2"
                            onClick={() => { setScanError(null); setIsScannerOpen(true); }}
                            aria-label="Escanear código de barras"
                        >
                            <i className="fa-solid fa-barcode text-2xl text-gray-500"></i>
                        </Button>
                        {claimSearchTerm && !selectedSaleForClaim && (
                            <div className="mt-2 border rounded-md bg-white shadow-sm overflow-hidden">
                                {filteredSalesForClaims.length > 0 ? (
                                    filteredSalesForClaims.map(sale => (
                                        <div 
                                            key={sale.id} 
                                            onClick={() => handleSelectSale(sale)}
                                            className="p-3 hover:bg-blue-50 cursor-pointer border-b last:border-b-0 flex justify-between items-center"
                                        >
                                            <div>
                                                <p className="font-bold text-gray-800">Orden #{sale.id}</p>
                                                <p className="text-sm text-gray-600">{sale.customerName} - {sale.date}</p>
                                            </div>
                                            <i className="fa-solid fa-chevron-right text-gray-400"></i>
                                        </div>
                                    ))
                                ) : (
                                    <p className="p-3 text-sm text-gray-500">No se encontraron ventas recientes (garantía 6 meses).</p>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {selectedSaleForClaim && (
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 animate-fade-in">
                        <div className="flex justify-between items-start mb-4 border-b pb-2">
                            <div>
                                <h3 className="font-bold text-lg text-gray-800">Seleccionar Productos para Reclamo</h3>
                                <p className="text-sm text-gray-500">Orden: {selectedSaleForClaim.id} | Cliente: {selectedSaleForClaim.customerName}</p>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => setSelectedSaleForClaim(null)}>
                                <i className="fa-solid fa-times mr-1"></i> Cancelar
                            </Button>
                        </div>

                        <div className="space-y-3">
                            {selectedSaleForClaim.items.map(item => {
                                // Special logic for splitting lenses
                                if (item.type === 'Lentes') {
                                    return (
                                        <React.Fragment key={item.id}>
                                            <ClaimRow 
                                                label="Cristal Ojo Derecho" 
                                                subLabel={item.name} 
                                                id={`${item.id}_OD`} 
                                            />
                                            <ClaimRow 
                                                label="Cristal Ojo Izquierdo" 
                                                subLabel={item.name} 
                                                id={`${item.id}_OI`} 
                                            />
                                        </React.Fragment>
                                    );
                                }
                                // Default for other items
                                return (
                                    <ClaimRow 
                                        key={item.id} 
                                        label={item.name} 
                                        subLabel={`SKU: ${item.sku}`} 
                                        id={item.id} 
                                    />
                                );
                            })}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button onClick={handleProcessClaim} className="bg-red-600 hover:bg-red-700 text-white">
                                <i className="fa-solid fa-triangle-exclamation mr-2"></i>
                                Registrar Reclamo
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            <Card title="Cumpleaños de la Semana">
                <p className="text-sm text-gray-500 mb-4">
                    Listado de clientes que celebran su cumpleaños durante la semana en curso ({format(startOfWeek(today, {weekStartsOn: 1}), 'dd/MM', {locale: es})} al {format(endOfWeek(today, {weekStartsOn: 1}), 'dd/MM', {locale: es})}).
                </p>
                
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-gray-600">
                        <thead className="text-sm text-gray-700 uppercase bg-gray-100">
                            <tr>
                                <th className="px-6 py-3">Fecha</th>
                                <th className="px-6 py-3">Cliente</th>
                                <th className="px-6 py-3 text-center">Edad (Cumple)</th>
                                <th className="px-6 py-3">Contacto</th>
                                <th className="px-6 py-3 text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="text-base">
                            {birthdaysInWeek.length > 0 ? (
                                birthdaysInWeek.map(customer => {
                                    const bdayDate = parseISO(customer.birthDate);
                                    const bdayThisYear = setYear(bdayDate, today.getFullYear());
                                    const isTodayBirthday = isSameDay(bdayThisYear, today);
                                    const age = getAge(customer.birthDate);
                                    
                                    return (
                                        <tr 
                                            key={customer.id} 
                                            className={`border-b transition-colors ${isTodayBirthday ? 'bg-amber-50 border-l-4 border-l-amber-400' : 'bg-white hover:bg-gray-50'}`}
                                        >
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className={`font-bold ${isTodayBirthday ? 'text-amber-700' : 'text-gray-700'}`}>
                                                        {format(bdayThisYear, 'EEEE dd', { locale: es })}
                                                    </span>
                                                    <span className="text-xs text-gray-400">{format(bdayThisYear, 'MMMM', { locale: es })}</span>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 font-medium">
                                                {customer.name}
                                                {isTodayBirthday && <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">¡Hoy!</span>}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {age ? age : '-'}
                                            </td>
                                            <td className="px-6 py-4 text-sm">
                                                <div><i className="fa-solid fa-envelope w-4 text-gray-400"></i> {customer.email || '-'}</div>
                                                <div><i className="fa-solid fa-phone w-4 text-gray-400"></i> {customer.phone || '-'}</div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex justify-center gap-2">
                                                    <Button 
                                                        variant="ghost" 
                                                        size="sm" 
                                                        onClick={() => onNavigate('Detalle Cliente', customer)}
                                                        title="Ver Perfil del Cliente"
                                                    >
                                                        <i className="fa-solid fa-eye"></i>
                                                    </Button>
                                                    <Button 
                                                        variant="ghost" 
                                                        size="sm" 
                                                        className={isTodayBirthday ? 'text-amber-600 hover:bg-amber-100' : ''}
                                                        onClick={() => handleSendEmail(customer)}
                                                        disabled={!customer.email}
                                                        title="Enviar Saludo por Correo"
                                                    >
                                                        <i className="fa-solid fa-paper-plane"></i>
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={5} className="text-center py-8 text-gray-500">
                                        No hay cumpleaños registrados para esta semana.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
            
            <Card>
                <div className="text-center py-8 text-gray-500">
                    <i className="fa-solid fa-hand-holding-heart text-4xl mb-3 text-gray-300"></i>
                    <p>Próximamente: Seguimiento automatizado de satisfacción.</p>
                </div>
            </Card>

            <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Orden">
                <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
            </Modal>
        </div>
    );
};

export default PostSales;