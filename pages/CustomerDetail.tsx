
import React, { useState, useMemo } from 'react';
import { Customer, Prescription, Sale, ClinicalImage, StockLensDetails, ContactLensDetails, Ophthalmologist } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import { formatCurrency, getAge, formatDateToString, formatRelativeTime } from '../utils/formatter';
import ImageViewerModal from '../components/ui/ImageViewerModal';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import ManualPrescriptionModal from '../components/modals/ManualPrescriptionModal';

interface CustomerDetailProps {
    customer: Customer;
    onNavigate: (page: string, data?: any) => void;
    onUpdateCustomer: (customer: Customer) => void;
    onAddPrescription: (prescription: Prescription) => void;
    onAddSale: (sale: Sale) => void;
    themeColor: string;
    sales: Sale[];
    ophthalmologists: Ophthalmologist[];
}

const PrescriptionComparison: React.FC<{ rxNew: Prescription, rxOld: Prescription, themeColor: string }> = ({ rxNew, rxOld, themeColor }) => {
    
    const compareValue = (oldVal: number, newVal: number) => {
        const diff = newVal - oldVal;
        if (Math.abs(diff) < 0.01) return { text: 'Sin cambios', color: 'text-gray-500' };
        
        let color = diff > 0 ? 'text-green-600' : 'text-red-600';
        const sign = diff > 0 ? '+' : '';
        
        return { text: `${sign}${diff.toFixed(2)}`, color };
    };
    
    const compareAxis = (oldVal: number, newVal: number) => {
        const diff = newVal - oldVal;
        if (diff === 0) return { text: 'Sin cambios', color: 'text-gray-500' };
        
        const color = Math.abs(diff) > 5 ? 'text-yellow-600' : 'text-gray-600';
        const sign = diff > 0 ? '+' : '';
        
        return { text: `${sign}${diff}°`, color };
    };

    const rows = [
        { param: 'OD Esfera', oldV: rxOld.rightEye.sph, newV: rxNew.rightEye.sph, comp: compareValue(rxOld.rightEye.sph, rxNew.rightEye.sph) },
        { param: 'OD Cilindro', oldV: rxOld.rightEye.cyl, newV: rxNew.rightEye.cyl, comp: compareValue(rxOld.rightEye.cyl, rxNew.rightEye.cyl) },
        { param: 'OD Eje', oldV: rxOld.rightEye.axis, newV: rxNew.rightEye.axis, comp: compareAxis(rxOld.rightEye.axis, rxNew.rightEye.axis) },
        { param: 'OI Esfera', oldV: rxOld.leftEye.sph, newV: rxNew.leftEye.sph, comp: compareValue(rxOld.leftEye.sph, rxNew.leftEye.sph) },
        { param: 'OI Cilindro', oldV: rxOld.leftEye.cyl, newV: rxNew.leftEye.cyl, comp: compareValue(rxOld.leftEye.cyl, rxNew.leftEye.cyl) },
        { param: 'OI Eje', oldV: rxOld.leftEye.axis, newV: rxNew.leftEye.axis, comp: compareAxis(rxOld.leftEye.axis, rxNew.leftEye.axis) },
        { param: 'Adición', oldV: rxOld.add || 0, newV: rxNew.add || 0, comp: compareValue(rxOld.add || 0, rxNew.add || 0) },
    ];
    
    return (
        <div className="animate-fade-in">
            <table className="w-full text-sm text-left text-gray-600">
                <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                        <th className="px-4 py-2">Parámetro</th>
                        <th className="px-4 py-2 text-center">Receta Anterior ({rxOld.date})</th>
                        <th className="px-4 py-2 text-center">Receta Actual ({rxNew.date})</th>
                        <th className="px-4 py-2 text-center">Cambio</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.param} className="bg-white border-b hover:bg-gray-50">
                            <td className="px-4 py-2 font-semibold">{row.param}</td>
                            <td className="px-4 py-2 text-center font-mono">{row.oldV.toFixed(2)}</td>
                            <td className="px-4 py-2 text-center font-mono">{row.newV.toFixed(2)}</td>
                            <td className={`px-4 py-2 text-center font-bold ${row.comp.color}`}>{row.comp.text}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

const DetailRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
    value || value === 0 ? (
        <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
            <p className="text-base text-gray-800 font-medium">{value}</p>
        </div>
    ) : null
);

const LensDetails: React.FC<{ details: StockLensDetails }> = ({ details }) => (
    <ul className="text-xs text-gray-600 space-y-1 mt-1 pl-2 border-l-2 ml-1">
        <li><strong>Foco:</strong> {details.foco}</li>
        <li><strong>Material:</strong> {details.material}</li>
        <li><strong>Índice:</strong> {details.indiceRefraccion}</li>
        <li><strong>Trat.:</strong> {details.tratamientos?.join(', ')}</li>
        <li><strong>Color:</strong> {details.color}</li>
        <li><strong>Fotocromático:</strong> {details.fotocromatico}</li>
        <li><strong>Diámetro:</strong> {details.diametro}mm</li>
        {details.adicion && details.adicion !== '0' && <li><strong>Adición (Lente):</strong> {details.adicion}</li>}
    </ul>
);

const ContactLensDetailsDisplay: React.FC<{ details: ContactLensDetails }> = ({ details }) => (
    <ul className="text-xs text-gray-600 space-y-1 mt-1 pl-2 border-l-2 ml-1">
        <li><strong>Marca:</strong> {details.marca} - {details.nombreProducto}</li>
        <li><strong>Foco:</strong> {details.foco}</li>
        <li><strong>Material:</strong> {details.material}</li>
        <li><strong>Color:</strong> {details.color}</li>
        {details.curvaBase && <li><strong>Curva Base:</strong> {details.curvaBase}</li>}
        {details.diametro && <li><strong>Diámetro:</strong> {details.diametro}mm</li>}
    </ul>
);

const PrescriptionDetailItem: React.FC<{ rx: Prescription; onNavigate: (page: string, data?: any) => void }> = ({ rx, onNavigate }) => {
    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <div className="border rounded-lg bg-gray-50/50 transition-shadow hover:shadow-md">
            <header className="p-4 cursor-pointer flex justify-between items-center" onClick={() => setIsExpanded(!isExpanded)}>
                <div>
                    <p className="font-bold text-lg text-gray-800">Receta del {rx.date}</p>
                    <p className="text-sm text-gray-500">
                        <span className="font-semibold">OD:</span> {rx.rightEye.sph.toFixed(2)} / {rx.rightEye.cyl.toFixed(2)} / {rx.rightEye.axis}°
                        <span className="mx-2 text-gray-300">|</span>
                        <span className="font-semibold">OI:</span> {rx.leftEye.sph.toFixed(2)} / {rx.leftEye.cyl.toFixed(2)} / {rx.leftEye.axis}°
                        {(rx.add || 0) > 0 && <span className="mx-2 text-gray-300">|</span>}
                        {(rx.add || 0) > 0 && <><span className="font-semibold">ADD:</span> {(rx.add || 0).toFixed(2)}</>}
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onNavigate('Punto de Venta', rx); }}>Reutilizar</Button>
                    <i className={`fa-solid fa-chevron-down text-gray-500 transition-transform ${isExpanded ? 'rotate-180' : ''}`}></i>
                </div>
            </header>
            {isExpanded && (
                <div className="p-4 border-t bg-white animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-3">
                            <h4 className="font-semibold text-base border-b pb-1 mb-2">Refracción y Adición</h4>
                            <DetailRow label="OD (Lejos)" value={`${rx.rightEye.sph.toFixed(2)} / ${rx.rightEye.cyl.toFixed(2)} / ${rx.rightEye.axis}°`} />
                            <DetailRow label="OI (Lejos)" value={`${rx.leftEye.sph.toFixed(2)} / ${rx.leftEye.cyl.toFixed(2)} / ${rx.leftEye.axis}°`} />
                            <DetailRow label="Adición (ADD)" value={rx.add?.toFixed(2)} />
                            <DetailRow label="Adición Intermedia" value={rx.add_int?.toFixed(2)} />
                        </div>
                        <div className="space-y-3">
                            <h4 className="font-semibold text-base border-b pb-1 mb-2">Parámetros de Montaje</h4>
                            <DetailRow label="Distancia Pupilar (Lejos / Cerca)" value={`${rx.pdLejos || '—'}mm / ${rx.pdCerca || '—'}mm`} />
                            <DetailRow label="Alturas Focales (OD / OI)" value={`${rx.alturaOD || '—'}mm / ${rx.alturaOI || '—'}mm`} />
                            <DetailRow label="Prisma OD" value={rx.prismaOD ? `${rx.prismaOD}Δ Base ${rx.prismaBaseOD}` : null} />
                            <DetailRow label="Prisma OI" value={rx.prismaOI ? `${rx.prismaOI}Δ Base ${rx.prismaBaseOI}` : null} />
                        </div>
                        <div className="space-y-4">
                            <h4 className="font-semibold text-base border-b pb-1 mb-2">Cristales Seleccionados</h4>
                            { (rx.selectedLenses && rx.selectedLenses.length > 0) ? (
                                rx.selectedLenses.map(lens => (
                                    <div key={lens.id} className="text-sm">
                                        <p className="font-bold">{lens.name}</p>
                                        {lens.stockLensDetails && <LensDetails details={lens.stockLensDetails} />}
                                        {lens.contactLensDetails && <ContactLensDetailsDisplay details={lens.contactLensDetails} />}
                                    </div>
                                ))
                            ) : (rx.stockLensDetails) ? (
                                <div className="text-sm">
                                    <p className="font-bold">Cristal Definido (sin selección final)</p>
                                    <LensDetails details={rx.stockLensDetails} />
                                </div>
                            ) : (
                                <p className="text-sm text-gray-500">No hay detalles de cristales registrados.</p>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};


const CustomerDetail: React.FC<CustomerDetailProps> = ({ customer, onNavigate, onUpdateCustomer, onAddPrescription, onAddSale, themeColor, sales, ophthalmologists }) => {
    const [clinicalNotes, setClinicalNotes] = useState(customer.clinicalNotes || '');
    const [viewingImage, setViewingImage] = useState<string | null>(null);
    const [isImageModalOpen, setIsImageModalOpen] = useState(false);
    const [newImage, setNewImage] = useState({ url: '', description: '' });
    const [isDoctorMode, setIsDoctorMode] = useState(false);
    
    const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);

    const purchaseHistory = useMemo(() => {
        if (!sales || !customer) return [];
        return sales
            .filter(sale => sale.customerId === customer.id)
            .sort((a, b) => new Date(`${b.date}T${b.time || '00:00'}`).getTime() - new Date(`${a.date}T${a.time || '00:00'}`).getTime());
    }, [sales, customer]);

    // Calculate statistics for the customer
    const customerStats = useMemo(() => {
        if (!purchaseHistory || purchaseHistory.length === 0) return null;

        const totalPurchases = purchaseHistory.length;
        const totalSpent = purchaseHistory.reduce((sum, sale) => sum + sale.total, 0);
        const averageTicket = totalSpent / totalPurchases;

        // Frequency Calculation
        let frequencyText = "N/A";
        if (totalPurchases > 1) {
            const firstDate = new Date(purchaseHistory[totalPurchases - 1].date).getTime();
            const lastDate = new Date(purchaseHistory[0].date).getTime();
            const diffDays = Math.abs((lastDate - firstDate) / (1000 * 60 * 60 * 24));
            const avgDays = diffDays / (totalPurchases - 1);
            
            if (avgDays > 365) frequencyText = `Cada ${(avgDays/365).toFixed(1)} años`;
            else if (avgDays > 30) frequencyText = `Cada ${(avgDays/30).toFixed(1)} meses`;
            else frequencyText = `Cada ${avgDays.toFixed(0)} días`;
        } else {
            frequencyText = "Cliente Nuevo";
        }

        // Preferred Purchase Type
        const typeCounts: Record<string, number> = {};
        purchaseHistory.flatMap(s => s.items).forEach(item => {
            // Use item type or a fallback if undefined
            const type = item.type || 'Otros';
            typeCounts[type] = (typeCounts[type] || 0) + item.quantity;
        });
        
        const sortedTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
        const preferredType = sortedTypes.length > 0 ? sortedTypes[0][0] : 'Varios';

        // Last Purchase details
        const lastSale = purchaseHistory[0];
        const lastPurchaseDateFull = `${lastSale.date}T${lastSale.time || '00:00'}`;
        const lastPurchaseRelative = formatRelativeTime(lastPurchaseDateFull);
        
        const lastPurchaseItems = lastSale.items.map(i => i.name).join(', ');
        const lastPurchaseSummary = lastPurchaseItems.length > 45 
            ? lastPurchaseItems.substring(0, 45) + '...' 
            : lastPurchaseItems;

        // NEW: Economic Behavior Analysis
        const today = new Date();
        let overdueDebtCount = 0;
        let totalDebt = 0;
        let totalDaysToPay = 0;
        let fullyPaidCount = 0;

        purchaseHistory.forEach(sale => {
            const saleDate = new Date(sale.date + 'T' + (sale.time || '00:00'));
            totalDebt += sale.balanceDue;

            if (sale.balanceDue > 0) {
                const diffTime = today.getTime() - saleDate.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays > 21) { // 3 weeks
                    overdueDebtCount++;
                }
            } else {
                // Sale is fully paid
                // Find the last payment date
                if (sale.payments.length > 0) {
                    // Sort payments to find the last one
                    const paymentsSorted = [...sale.payments].sort((a, b) => {
                         const dateA = new Date(a.date + 'T' + (a.time || '00:00')).getTime();
                         const dateB = new Date(b.date + 'T' + (b.time || '00:00')).getTime();
                         return dateB - dateA;
                    });
                    const lastPayment = paymentsSorted[0];
                    const lastPaymentDate = new Date(lastPayment.date + 'T' + (lastPayment.time || '00:00'));
                    
                    const timeToPay = Math.max(0, lastPaymentDate.getTime() - saleDate.getTime());
                    const daysToPay = Math.ceil(timeToPay / (1000 * 60 * 60 * 24));
                    
                    totalDaysToPay += daysToPay;
                    fullyPaidCount++;
                }
            }
        });

        let ecoBehaviorText = "Sin historial suficiente";
        let ecoBehaviorColor = "text-gray-500";
        let ecoIcon = "fa-circle-question";

        if (overdueDebtCount > 0) {
            ecoBehaviorText = "Morosidad (>3 sem)";
            ecoBehaviorColor = "text-red-600";
            ecoIcon = "fa-circle-exclamation";
        } else if (totalDebt > 0) {
            ecoBehaviorText = "Saldo Pendiente (Normal)";
            ecoBehaviorColor = "text-yellow-600";
            ecoIcon = "fa-clock";
        } else if (fullyPaidCount > 0) {
            const avgDays = totalDaysToPay / fullyPaidCount;
            if (avgDays <= 1) {
                ecoBehaviorText = "Pago Inmediato";
                ecoBehaviorColor = "text-green-600";
                ecoIcon = "fa-check-circle";
            } else if (avgDays <= 21) {
                ecoBehaviorText = "Pago Normal (<3 sem)";
                ecoBehaviorColor = "text-blue-600";
                ecoIcon = "fa-thumbs-up";
            } else {
                ecoBehaviorText = "Pago Lento (>3 sem)";
                ecoBehaviorColor = "text-orange-600";
                ecoIcon = "fa-hourglass-half";
            }
        }

        // NEW: Claims Detection
        const notesLower = (customer.clinicalNotes || '').toLowerCase();
        const claimKeywords = ['reclamo', 'garantía', 'garantia', 'devolución', 'devolucion', 'queja', 'malo', 'error', 'problema'];
        const hasClaims = claimKeywords.some(kw => notesLower.includes(kw));
        
        const claimsText = hasClaims ? "Posibles Reclamos" : "Sin Reclamos";
        const claimsColor = hasClaims ? "text-orange-600" : "text-green-600";
        const claimsIcon = hasClaims ? "fa-triangle-exclamation" : "fa-shield-heart";

        return {
            frequency: frequencyText,
            preferredType,
            averageTicket,
            lastPurchaseRelative,
            lastPurchaseSummary,
            ecoBehaviorText,
            ecoBehaviorColor,
            ecoIcon,
            totalDebt,
            claimsText,
            claimsColor,
            claimsIcon
        };
    }, [purchaseHistory, customer]);

    if (!customer) {
        return <Card title="Error"><p>No se ha podido cargar la información del cliente.</p></Card>;
    }
    
    const customerAge = getAge(customer.birthDate);
    const isCorporate = customer.customerType === 'corporate';
    
    const sortedPrescriptions = useMemo(() => {
        if (!customer.prescriptions) return [];
        return [...customer.prescriptions].sort((a, b) => new Date(`${b.date}T${b.time || '00:00'}`).getTime() - new Date(`${a.date}T${a.time || '00:00'}`).getTime());
    }, [customer.prescriptions]);

    const handleSaveNotes = () => {
        onUpdateCustomer({ ...customer, clinicalNotes });
        alert("Antecedentes clínicos guardados.");
    };

    const handleAddImage = () => {
        if (!newImage.url || !newImage.description) {
            alert("Por favor, complete la URL y la descripción de la imagen.");
            return;
        }
        const newImageRecord: ClinicalImage = {
            id: `img-${Date.now()}`,
            date: formatDateToString(new Date()),
            ...newImage,
        };
        const updatedImages = [...(customer.clinicalImages || []), newImageRecord];
        onUpdateCustomer({ ...customer, clinicalImages: updatedImages });
        setIsImageModalOpen(false);
        setNewImage({ url: '', description: '' });
    };
    
    const handleManualPrescriptionSave = (newRx: Prescription, price?: number) => {
        // 1. Update Global State via prop (Add Prescription)
        onAddPrescription(newRx);
        
        // 2. If price > 0, create a Sale Record
        if (price && price > 0) {
            const saleDate = newRx.date;
            const saleTime = new Date().toTimeString().slice(0, 5); // Current time as placeholder
            
            const newSale: Sale = {
                id: `sale-hist-${Date.now()}`,
                date: saleDate,
                time: saleTime,
                customerId: customer.id,
                customerName: customer.name,
                items: [
                    {
                        id: `item-hist-${Date.now()}`,
                        sku: 'HIST-RX',
                        name: 'Lente (Historial)',
                        type: 'Lentes',
                        price: price,
                        cost: 0,
                        stock: 0,
                        supplier: 'Histórico',
                        source: 'local',
                        quantity: 1,
                        branchId: customer.branchId,
                        calculatedPrice: price,
                        isPromoEligible: false,
                    }
                ],
                total: price,
                payments: [{ method: 'Efectivo', amount: price, date: saleDate, time: saleTime, user: 'Sistema (Histórico)' }],
                balanceDue: 0, // Assume paid
                prescriptionId: newRx.id,
                branchId: customer.branchId,
                tenantId: customer.tenantId,
                userName: 'Sistema (Histórico)',
            };
            onAddSale(newSale);
        }

        // 3. Update Local Customer object to reflect change immediately
        const updatedPrescriptions = [...(customer.prescriptions || []), newRx];
        onUpdateCustomer({ ...customer, prescriptions: updatedPrescriptions });
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="text-3xl font-bold text-gray-800">{isCorporate ? customer.companyName : customer.name}</h2>
                    <p className="text-lg text-gray-500">
                      {isCorporate ? customer.companyRUT : customer.rut}
                      {!isCorporate && customerAge && ` (${customerAge} años)`}
                    </p>
                </div>
                <Button onClick={() => onNavigate('Clientes')}>
                    <i className="fa-solid fa-arrow-left mr-2"></i>Volver a Clientes
                </Button>
            </div>

            {isCorporate && (
                <Card title="Información de la Empresa">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-base">
                        <div><p className="font-semibold text-gray-500">Dirección</p><p className="text-gray-800 font-medium">{customer.companyAddress || 'N/A'}</p></div>
                        <div><p className="font-semibold text-gray-500">Teléfono</p><p className="text-gray-800 font-medium">{customer.companyPhone || 'N/A'}</p></div>
                        <div><p className="font-semibold text-gray-500">Email</p><p className="text-gray-800 font-medium">{customer.companyEmail || 'N/A'}</p></div>
                        <div><p className="font-semibold text-gray-500">Giro</p><p className="text-gray-800 font-medium">{customer.companyGiro || 'N/A'}</p></div>
                    </div>
                </Card>
            )}

            <Card title={isCorporate ? "Información del Contacto" : "Información de Contacto"}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-base">
                    {isCorporate && (
                        <div><p className="font-semibold text-gray-500">Nombre Contacto</p><p className="text-gray-800 font-medium">{customer.name || 'N/A'}</p></div>
                    )}
                    <div><p className="font-semibold text-gray-500">RUT {isCorporate ? 'Contacto' : ''}</p><p className="text-gray-800 font-medium">{customer.rut || 'N/A'}</p></div>
                    <div><p className="font-semibold text-gray-500">Email {isCorporate ? 'Contacto' : ''}</p><p className="text-gray-800 font-medium">{customer.email || 'N/A'}</p></div>
                    <div><p className="font-semibold text-gray-500">Teléfono {isCorporate ? 'Contacto' : ''}</p><p className="text-gray-800 font-medium">{customer.phone || 'N/A'}</p></div>
                    <div><p className="font-semibold text-gray-500">Última Visita</p><p className="text-gray-800 font-medium">{customer.lastVisit || 'N/A'}</p></div>
                </div>
            </Card>

             <Card title="Antecedentes Clínicos y Patologías" actions={
                <Button onClick={handleSaveNotes} themeColor={themeColor}><i className="fa-solid fa-save mr-2"></i>Guardar</Button>
             }>
                <textarea 
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    rows={5}
                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3"
                    placeholder="Registre aquí antecedentes médicos, patologías oculares, alergias, medicamentos relevantes, etc."
                />
             </Card>

             <Card title="Imágenes Clínicas Adjuntas" actions={
                 <Button onClick={() => setIsImageModalOpen(true)}><i className="fa-solid fa-plus mr-2"></i>Añadir Imagen</Button>
             }>
                {customer.clinicalImages && customer.clinicalImages.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {customer.clinicalImages.map(image => (
                            <div key={image.id} className="group relative cursor-pointer" onClick={() => setViewingImage(image.url)}>
                                <img src={image.url} alt={image.description} className="w-full h-24 object-cover rounded-lg shadow-md transition-transform group-hover:scale-105" />
                                <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all rounded-lg flex items-center justify-center">
                                    <i className="fa-solid fa-search-plus text-white text-2xl opacity-0 group-hover:opacity-100"></i>
                                </div>
                                <p className="text-xs text-gray-600 mt-1 truncate" title={image.description}>{image.description}</p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-center py-4 text-gray-400">No hay imágenes clínicas adjuntas.</p>
                )}
             </Card>

            <Card>
                <div className="p-0 border-b border-gray-200 flex flex-wrap justify-between items-center gap-2 mb-4">
                    <h3 className="text-xl font-semibold text-gray-800">Historial de Recetas</h3>
                    <div className="flex items-center gap-2">
                        <Button onClick={() => setIsPrescriptionModalOpen(true)} themeColor={themeColor} size="sm">
                            <i className="fa-solid fa-plus mr-1"></i> Agregar
                        </Button>
                        {sortedPrescriptions.length >= 2 && (
                            <div className="flex items-center space-x-2">
                                <label htmlFor="doctorModeToggle" className="text-sm font-medium text-gray-600">Modo Doctor</label>
                                <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                                    <input 
                                        type="checkbox" 
                                        name="doctorModeToggle" 
                                        id="doctorModeToggle"
                                        checked={isDoctorMode}
                                        onChange={() => setIsDoctorMode(!isDoctorMode)}
                                        className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                                        style={{'--theme-color': themeColor} as any}
                                    />
                                    <label htmlFor="doctorModeToggle" className="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 cursor-pointer"></label>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {isDoctorMode && sortedPrescriptions.length >= 2 ? (
                    <PrescriptionComparison rxNew={sortedPrescriptions[0]} rxOld={sortedPrescriptions[1]} themeColor={themeColor}/>
                ) : (
                     <div className="space-y-3">
                        {sortedPrescriptions.length > 0 ? sortedPrescriptions.map((rx: Prescription) => (
                           <PrescriptionDetailItem key={rx.id} rx={rx} onNavigate={onNavigate} />
                        )) : (
                            <p className="text-center py-4 text-gray-400">Sin historial de recetas.</p>
                        )}
                    </div>
                )}
            </Card>

             <Card title="Historial de Compras">
                <div className="space-y-4">
                    {/* Customer Stats Dashboard inside the History Card */}
                    {customerStats && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200 mb-4">
                            {/* Original Stats */}
                            <div className="flex flex-col items-center text-center p-2">
                                <div className="text-2xl text-blue-500 mb-1"><i className="fa-solid fa-rotate"></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Frecuencia</span>
                                <span className="font-semibold text-gray-800 text-sm">{customerStats.frequency}</span>
                            </div>
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200">
                                <div className="text-2xl text-purple-500 mb-1"><i className="fa-solid fa-tags"></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Tipo Histórico</span>
                                <span className="font-semibold text-gray-800 text-sm">{customerStats.preferredType}</span>
                            </div>
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200">
                                <div className="text-2xl text-green-500 mb-1"><i className="fa-solid fa-sack-dollar"></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Ticket Promedio</span>
                                <span className="font-semibold text-gray-800 text-sm">{formatCurrency(customerStats.averageTicket)}</span>
                            </div>
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200">
                                <div className="text-2xl text-orange-500 mb-1"><i className="fa-solid fa-clock-rotate-left"></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Última Compra</span>
                                <span className="font-semibold text-gray-800 text-sm mb-1">{customerStats.lastPurchaseRelative}</span>
                                <span className="text-[10px] text-gray-500 leading-tight">{customerStats.lastPurchaseSummary}</span>
                            </div>
                            
                            {/* New Stats: Economic & Claims */}
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200 lg:border-l-0 lg:border-t xl:border-t-0 xl:border-l">
                                <div className={`text-2xl mb-1 ${customerStats.ecoBehaviorColor}`}><i className={`fa-solid ${customerStats.ecoIcon}`}></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Comp. Económico</span>
                                <span className={`font-semibold text-sm ${customerStats.ecoBehaviorColor}`}>{customerStats.ecoBehaviorText}</span>
                            </div>
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200 lg:border-t xl:border-t-0">
                                <div className={`text-2xl mb-1 ${customerStats.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}><i className="fa-solid fa-money-bill-transfer"></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Deuda Total</span>
                                <span className={`font-semibold text-sm ${customerStats.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>{formatCurrency(customerStats.totalDebt)}</span>
                            </div>
                            <div className="flex flex-col items-center text-center p-2 border-l border-gray-200 lg:border-t xl:border-t-0">
                                <div className={`text-2xl mb-1 ${customerStats.claimsColor}`}><i className={`fa-solid ${customerStats.claimsIcon}`}></i></div>
                                <span className="text-xs text-gray-500 font-bold uppercase">Reclamos/Garantías</span>
                                <span className={`font-semibold text-sm ${customerStats.claimsColor}`}>{customerStats.claimsText}</span>
                            </div>
                        </div>
                    )}

                     {purchaseHistory.length > 0 ? purchaseHistory.map((sale: Sale) => {
                        const associatedRx = sortedPrescriptions.find(rx => rx.id === sale.prescriptionId);
                        return (
                            <div key={sale.id} className="p-4 border bg-white rounded-lg shadow-sm">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <p className="font-semibold text-lg text-gray-800">Compra del {sale.date} a las {sale.time} hrs.</p>
                                        {associatedRx && (
                                            <div className="mt-1">
                                                <span className="text-sm font-semibold text-teal-800 bg-teal-100 px-2 py-1 rounded-full">
                                                    <i className="fa-solid fa-file-medical mr-1"></i>
                                                    Receta del {associatedRx.date}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-xl text-gray-800">{formatCurrency(sale.total)}</p>
                                        {sale.balanceDue > 0 ? (
                                            <span className="text-xs font-semibold bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">
                                                Saldo Pendiente: {formatCurrency(sale.balanceDue)}
                                            </span>
                                        ) : (
                                            <span className="text-xs font-semibold bg-green-100 text-green-800 px-2 py-1 rounded-full">
                                                Pagado
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <ul className="text-sm text-gray-700 list-disc list-inside ml-4 space-y-1">
                                    {sale.items.map(item => (
                                        <li key={item.id}>{item.name} <span className="text-gray-500">(x{item.quantity})</span></li>
                                    ))}
                                </ul>
                            </div>
                        )
                     }) : (
                         <p className="text-center py-4 text-gray-400">Sin historial de compras.</p>
                     )}
                </div>
            </Card>

            {viewingImage && <ImageViewerModal imageUrl={viewingImage} onClose={() => setViewingImage(null)} />}
            
            <Modal
                isOpen={isImageModalOpen}
                onClose={() => setIsImageModalOpen(false)}
                title="Añadir Imagen Clínica"
                footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setIsImageModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleAddImage} themeColor={themeColor}>Añadir</Button>
                    </div>
                }
            >
                <div className="space-y-4">
                    <Input label="URL de la Imagen" value={newImage.url} onChange={(e) => setNewImage(prev => ({...prev, url: e.target.value}))} placeholder="https://ejemplo.com/imagen.jpg" />
                    <Input label="Descripción" value={newImage.description} onChange={(e) => setNewImage(prev => ({...prev, description: e.target.value}))} placeholder="Ej: Fondo de ojo derecho" />
                </div>
            </Modal>
            
            <ManualPrescriptionModal
                isOpen={isPrescriptionModalOpen}
                onClose={() => setIsPrescriptionModalOpen(false)}
                onSave={handleManualPrescriptionSave}
                customer={customer}
                themeColor={themeColor}
                branchId={customer.branchId}
                tenantId={customer.tenantId}
                ophthalmologists={ophthalmologists}
            />

             <style>{`
                .toggle-checkbox:checked {
                    right: 0;
                    border-color: var(--theme-color);
                }
                .toggle-checkbox:checked + .toggle-label {
                    background-color: var(--theme-color);
                }
            `}</style>
        </div>
    );
};

export default CustomerDetail;
