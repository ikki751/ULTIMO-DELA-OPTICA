
import React, { useState, useMemo } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import { Customer } from '../types';
import DatePickerInput from '../components/ui/DatePickerInput';
import { parseDateString, formatDateToString, getAge, validateRUT, formatRUT, formatChileanMobile, formatChileanLandline, formatCurrency } from '../utils/formatter';
import NewCustomerModal from '../components/modals/NewCustomerModal';
import InteractiveBarChart from '../components/charts/InteractiveBarChart';
import DonutChart from '../components/charts/DonutChart';

const emptyCustomer: Omit<Customer, 'id' | 'lastVisit' | 'prescriptions' | 'purchaseHistory' | 'branchId' | 'tenantId'> = {
    customerType: 'individual',
    rut: '', name: '', email: '', phone: '', landline: '', birthDate: '',
    companyName: '', companyRUT: '', companyAddress: '', companyPhone: '', companyEmail: '', companyGiro: ''
};

// --- NEW COMPONENT: Customer Analysis Modal ---
const CustomerAnalysisModal: React.FC<{ isOpen: boolean; onClose: () => void; customers: Customer[]; themeColor: string }> = ({ isOpen, onClose, customers, themeColor }) => {
    
    const analysis = useMemo(() => {
        // 1. Top Frequent Customers
        const frequent = [...customers]
            .map(c => ({ name: c.name, count: c.purchaseHistory.length, id: c.id }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .filter(c => c.count > 0);

        // 2. Top High Value Customers
        const highValue = [...customers]
            .map(c => ({ 
                name: c.name, 
                total: c.purchaseHistory.reduce((sum, sale) => sum + sale.total, 0),
                id: c.id
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 5)
            .filter(c => c.total > 0);

        // 3. Age Ranges & Frequency
        const ageGroups = { '0-18': 0, '19-30': 0, '31-50': 0, '51-65': 0, '65+': 0 };
        const ageSalesValue = { '0-18': 0, '19-30': 0, '31-50': 0, '51-65': 0, '65+': 0 };
        const ageSalesCount = { '0-18': 0, '19-30': 0, '31-50': 0, '51-65': 0, '65+': 0 };
        const ageCustomerCount = { '0-18': 0, '19-30': 0, '31-50': 0, '51-65': 0, '65+': 0 };

        customers.forEach(c => {
            const age = getAge(c.birthDate);
            if (age === null) return;

            let group: keyof typeof ageGroups = '19-30'; // Default
            if (age <= 18) group = '0-18';
            else if (age <= 30) group = '19-30';
            else if (age <= 50) group = '31-50';
            else if (age <= 65) group = '51-65';
            else group = '65+';

            ageGroups[group]++;
            ageCustomerCount[group]++;
            
            const customerTotal = c.purchaseHistory.reduce((sum, sale) => sum + sale.total, 0);
            const customerSalesCount = c.purchaseHistory.length;
            
            ageSalesValue[group] += customerTotal;
            ageSalesCount[group] += customerSalesCount;
        });

        const ageChartData = Object.keys(ageSalesValue).map(key => ({
            label: key,
            value: ageSalesValue[key as keyof typeof ageSalesValue]
        }));

        const ageFrequencyData = Object.keys(ageSalesCount).map(key => {
            const customersInGroup = ageCustomerCount[key as keyof typeof ageCustomerCount];
            const salesInGroup = ageSalesCount[key as keyof typeof ageSalesCount];
            return {
                range: key,
                avgFrequency: customersInGroup > 0 ? (salesInGroup / customersInGroup).toFixed(1) : '0.0',
                customerCount: customersInGroup
            };
        });

        // 4. Sales Type Breakdown
        let opticalCount = 0;
        let contactLensCount = 0;
        let productCount = 0;

        customers.forEach(c => {
            c.purchaseHistory.forEach(sale => {
                sale.items.forEach(item => {
                    if (item.type === 'Lentes' || item.type === 'Armazones') opticalCount++;
                    else if (item.type === 'Lentes de Contacto') contactLensCount++;
                    else productCount++;
                });
            });
        });

        const typeChartData = [
            { label: 'Receta Óptica', value: opticalCount },
            { label: 'Lentes de Contacto', value: contactLensCount },
            { label: 'Productos/Otros', value: productCount },
        ].filter(d => d.value > 0);

        return { frequent, highValue, ageChartData, ageFrequencyData, typeChartData };
    }, [customers]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Análisis General de Clientes" footer={<Button onClick={onClose} themeColor={themeColor}>Cerrar</Button>}>
            <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2">
                
                {/* Top Lists */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                        <h4 className="font-bold text-blue-800 mb-3 flex items-center gap-2">
                            <i className="fa-solid fa-trophy text-yellow-500"></i> Clientes Más Frecuentes
                        </h4>
                        <ul className="space-y-2">
                            {analysis.frequent.length > 0 ? analysis.frequent.map((c, i) => (
                                <li key={c.id} className="flex justify-between text-sm">
                                    <span className="font-medium text-gray-700">{i+1}. {c.name}</span>
                                    <span className="font-bold text-blue-600">{c.count} compras</span>
                                </li>
                            )) : <li className="text-gray-500 text-sm">Sin datos suficientes.</li>}
                        </ul>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg border border-green-100">
                        <h4 className="font-bold text-green-800 mb-3 flex items-center gap-2">
                            <i className="fa-solid fa-sack-dollar text-green-600"></i> Mayor Valor de Compra
                        </h4>
                        <ul className="space-y-2">
                            {analysis.highValue.length > 0 ? analysis.highValue.map((c, i) => (
                                <li key={c.id} className="flex justify-between text-sm">
                                    <span className="font-medium text-gray-700">{i+1}. {c.name}</span>
                                    <span className="font-bold text-green-600">{formatCurrency(c.total)}</span>
                                </li>
                            )) : <li className="text-gray-500 text-sm">Sin datos suficientes.</li>}
                        </ul>
                    </div>
                </div>

                {/* Age Analysis */}
                <div className="border rounded-lg p-4">
                    <h4 className="font-bold text-gray-800 mb-4">Ventas por Rango Etáreo</h4>
                    <div className="h-64 w-full">
                        <InteractiveBarChart data={analysis.ageChartData} themeColor={themeColor} />
                    </div>
                    <div className="mt-4 pt-4 border-t">
                        <h5 className="text-sm font-semibold text-gray-600 mb-2">Frecuencia de Compra por Edad</h5>
                        <div className="grid grid-cols-5 gap-2 text-center">
                            {analysis.ageFrequencyData.map((d) => (
                                <div key={d.range} className="bg-gray-100 rounded p-2">
                                    <p className="text-xs text-gray-500 font-bold">{d.range}</p>
                                    <p className="text-lg font-bold text-gray-800">{d.avgFrequency}</p>
                                    <p className="text-[10px] text-gray-400">compras/cli</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Sales Type Analysis */}
                <div className="border rounded-lg p-4 flex flex-col md:flex-row items-center gap-6">
                    <div className="flex-1 w-full">
                        <h4 className="font-bold text-gray-800 mb-2">Distribución por Tipo de Venta</h4>
                        <p className="text-sm text-gray-500 mb-4">Proporción de unidades vendidas según categoría.</p>
                        <ul className="space-y-2 text-sm">
                            {analysis.typeChartData.map((d) => (
                                <li key={d.label} className="flex justify-between border-b pb-1">
                                    <span className="text-gray-700">{d.label}</span>
                                    <span className="font-semibold">{d.value} un.</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="w-48 h-48 flex-shrink-0">
                        <DonutChart data={analysis.typeChartData} themeColor={themeColor} />
                    </div>
                </div>

            </div>
        </Modal>
    );
};


interface CustomersProps {
    customers: Customer[];
    setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
    onNavigate: (page: string, data?: any) => void;
    themeColor: string;
    branchId: string;
    tenantId: string;
}

const Customers: React.FC<CustomersProps> = ({ customers, setCustomers, onNavigate, themeColor, branchId, tenantId }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [showPrescriptionCustomersOnly, setShowPrescriptionCustomersOnly] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isNewModalOpen, setIsNewModalOpen] = useState(false);
    const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false); // State for Analysis Modal
    const [editingCustomer, setEditingCustomer] = useState<Partial<Customer> | null>(null);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [customerToDelete, setCustomerToDelete] = useState<string | null>(null);

    const [isCorporateEdit, setIsCorporateEdit] = useState(false);
    const [formErrors, setFormErrors] = useState<{ rut?: string, companyRUT?: string }>({});

    const handleOpenModal = (customer: Customer | null) => {
        if (customer) { // Edit
            setEditingCustomer({ ...customer });
            setIsCorporateEdit(customer.customerType === 'corporate');
            setFormErrors({});
            setIsEditModalOpen(true);
        } else { // New
            setIsNewModalOpen(true);
        }
    };

    const handleSaveCustomer = () => {
        if (!editingCustomer) return;

        let errors: { rut?: string, companyRUT?: string } = {};
        if (isCorporateEdit) {
            if (!editingCustomer.companyName || !editingCustomer.companyRUT) {
                alert("Nombre y RUT de la empresa son obligatorios.");
                return;
            }
            if (!validateRUT(editingCustomer.companyRUT)) errors.companyRUT = "RUT de empresa inválido.";
        } else {
            if (!editingCustomer.name || !editingCustomer.rut) {
                alert("RUT y Nombre son obligatorios.");
                return;
            }
            if (!validateRUT(editingCustomer.rut)) errors.rut = "RUT inválido.";
        }
        
        if (Object.keys(errors).length > 0) {
            setFormErrors(errors);
            return;
        }

        const customerToSave = {
            ...editingCustomer,
            customerType: isCorporateEdit ? 'corporate' : 'individual',
        } as Customer;

        setCustomers(prev => {
            return prev.map(c => c.id === customerToSave.id ? customerToSave : c);
        });
        setIsEditModalOpen(false);
        setEditingCustomer(null);
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setEditingCustomer(prev => prev ? { ...prev, [name]: value } : null);
        if ((name === 'rut' && formErrors.rut) || (name === 'companyRUT' && formErrors.companyRUT)) {
            setFormErrors(prev => ({ ...prev, [name]: undefined }));
        }
    };
    
    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        const formatted = name === 'companyPhone' ? formatChileanLandline(value) : formatChileanMobile(value);
        setEditingCustomer(prev => prev ? { ...prev, [name]: formatted } : null);
    };

    const handleLandlineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatChileanLandline(e.target.value);
        setEditingCustomer(prev => prev ? { ...prev, landline: formatted } : null);
    };

    const handleDateChange = (date: Date | null) => {
        setEditingCustomer(prev => prev ? { ...prev, birthDate: formatDateToString(date) } : null);
    };
    
    // FIX: Add missing RUT change handlers for real-time formatting and validation.
    const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatRUT(rawValue);
        setEditingCustomer(p => p ? { ...p, rut: formatted } : null);

        const cleanRut = rawValue.replace(/[^0-9kK]/g, '');
        if (cleanRut.length > 1 && !validateRUT(cleanRut)) {
            setFormErrors(prev => ({...prev, rut: 'RUT inválido.'}));
        } else {
            setFormErrors(prev => ({...prev, rut: undefined}));
        }
    };

    const handleCompanyRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatRUT(rawValue);
        setEditingCustomer(p => p ? { ...p, companyRUT: formatted } : null);

        if (rawValue.length > 1 && !validateRUT(rawValue)) {
            setFormErrors(prev => ({...prev, companyRUT: 'RUT inválido.'}));
        } else {
            setFormErrors(prev => ({...prev, companyRUT: undefined}));
        }
    };

    const handleCustomerCreated = (newCustomer: Customer) => {
        setCustomers(prev => [newCustomer, ...prev]);
        setIsNewModalOpen(false);
    };

    const handleDeleteCustomer = (id: string) => {
        setCustomerToDelete(id);
        setIsConfirmModalOpen(true);
    };
    
    const confirmDeleteCustomer = () => {
        if (customerToDelete) {
            setCustomers(prev => prev.filter(c => c.id !== customerToDelete));
            setIsConfirmModalOpen(false);
            setCustomerToDelete(null);
        }
    };

    const handleViewProfile = (customer: Customer) => {
        onNavigate('Detalle Cliente', customer);
    };

    const filteredCustomers = useMemo(() => {
        let filtered = customers;
        if (showPrescriptionCustomersOnly) {
            filtered = filtered.filter(c => c.prescriptions && c.prescriptions.length > 0);
        }
        if (!searchTerm) return filtered;
        
        const cleanedSearchTerm = searchTerm.toLowerCase().replace(/[.-]/g, '');
        return filtered.filter(c => 
            c.name.toLowerCase().includes(cleanedSearchTerm) ||
            c.rut.replace(/[.-]/g, '').includes(cleanedSearchTerm) ||
            (c.companyName && c.companyName.toLowerCase().includes(cleanedSearchTerm)) ||
            (c.companyRUT && c.companyRUT.replace(/[.-]/g, '').includes(cleanedSearchTerm))
        );
    }, [customers, searchTerm, showPrescriptionCustomersOnly]);
    
    return (
        <>
            <Card title="Gestión de Clientes" actions={
                <div className="flex gap-2">
                    <Button onClick={() => setIsAnalysisModalOpen(true)} variant="secondary">
                        <i className="fa-solid fa-chart-pie mr-2"></i>Análisis General
                    </Button>
                    <Button onClick={() => handleOpenModal(null)} themeColor={themeColor}>
                        <i className="fa-solid fa-user-plus mr-2"></i>Nuevo Cliente
                    </Button>
                </div>
            }>
                <div className="mb-4 flex flex-col md:flex-row gap-4 items-end">
                    <Input
                        label="Buscar por Nombre o RUT"
                        placeholder="Buscar cliente o empresa..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        containerClassName="flex-grow"
                    />
                    <div className="flex items-center space-x-2 pb-3">
                        <input
                            id="receta-filter"
                            type="checkbox"
                            checked={showPrescriptionCustomersOnly}
                            onChange={(e) => setShowPrescriptionCustomersOnly(e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 focus:ring-blue-500"
                            style={{ accentColor: themeColor }}
                        />
                        <label htmlFor="receta-filter" className="font-medium text-gray-700 select-none cursor-pointer">
                            Solo con Recetas
                        </label>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Nombre / Empresa</th>
                                <th scope="col" className="px-6 py-3">RUT</th>
                                <th scope="col" className="px-6 py-3">Teléfono</th>
                                <th scope="col" className="px-6 py-3">Última Visita</th>
                                <th scope="col" className="px-6 py-3">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCustomers.map((customer) => (
                                <tr key={customer.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                                        {customer.customerType === 'corporate' ? customer.companyName : customer.name}
                                    </td>
                                    <td className="px-6 py-4">{customer.customerType === 'corporate' ? customer.companyRUT : customer.rut}</td>
                                    <td className="px-6 py-4">{customer.customerType === 'corporate' ? customer.companyPhone : customer.phone}</td>
                                    <td className="px-6 py-4">{customer.lastVisit}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex space-x-2">
                                            <Button variant="ghost" size="sm" onClick={() => handleViewProfile(customer)} themeColor={themeColor} title="Ver Perfil"><i className="fa-solid fa-eye"></i></Button>
                                            <Button variant="ghost" size="sm" onClick={() => handleOpenModal(customer)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                                            <Button variant="danger-ghost" size="sm" onClick={() => handleDeleteCustomer(customer.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                             {filteredCustomers.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-center py-10 text-gray-500">No se encontraron clientes.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            <NewCustomerModal
                isOpen={isNewModalOpen}
                onClose={() => setIsNewModalOpen(false)}
                onCustomerCreated={handleCustomerCreated}
                customers={customers}
                themeColor={themeColor}
                branchId={branchId}
                tenantId={tenantId}
            />

            <CustomerAnalysisModal 
                isOpen={isAnalysisModalOpen}
                onClose={() => setIsAnalysisModalOpen(false)}
                customers={customers}
                themeColor={themeColor}
            />

            {editingCustomer && (
                <Modal 
                    isOpen={isEditModalOpen} 
                    onClose={() => setIsEditModalOpen(false)} 
                    title='Editar Cliente'
                    footer={
                        <div className="flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancelar</Button>
                            <Button onClick={handleSaveCustomer} themeColor={themeColor}>Guardar</Button>
                        </div>
                    }
                >
                    <div className="flex items-center space-x-2 mb-6">
                        <input id="isCorporateEdit" type="checkbox" checked={isCorporateEdit} onChange={(e) => setIsCorporateEdit(e.target.checked)} className="h-4 w-4 rounded border-gray-300" style={{ accentColor: themeColor }}/>
                        <label htmlFor="isCorporateEdit" className="font-medium text-gray-700 select-none cursor-pointer">Persona jurídica</label>
                    </div>
                    {isCorporateEdit ? (
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 max-h-[60vh] overflow-y-auto pr-2">
                            <div className="md:col-span-2 pt-2">
                                <h4 className="text-base font-semibold text-gray-500 uppercase tracking-wider border-b pb-2">Datos de la Empresa</h4>
                            </div>
                            <Input name="companyName" label="Nombre Empresa" value={editingCustomer.companyName || ''} onChange={handleInputChange} containerClassName="md:col-span-2"/>
                            <Input name="companyRUT" label="RUT Empresa" value={editingCustomer.companyRUT || ''} onChange={handleCompanyRutChange} error={formErrors.companyRUT} />
                            <Input name="companyGiro" label="Giro" value={editingCustomer.companyGiro || ''} onChange={handleInputChange} />
                            <Input name="companyAddress" label="Dirección Empresa" value={editingCustomer.companyAddress || ''} onChange={handleInputChange} containerClassName="md:col-span-2" />
                            <Input name="companyPhone" label="Teléfono Empresa" value={editingCustomer.companyPhone || ''} onChange={handlePhoneChange} />
                            <Input name="companyEmail" label="Correo electrónico empresa" type="email" value={editingCustomer.companyEmail || ''} onChange={handleInputChange} />
                
                            <div className="md:col-span-2 pt-4">
                                <h4 className="text-base font-semibold text-gray-500 uppercase tracking-wider border-b pb-2">Datos del Contacto</h4>
                            </div>
                            <Input name="name" label="Nombre contacto" value={editingCustomer.name || ''} onChange={handleInputChange} />
                            <Input name="rut" label="RUT Contacto" value={editingCustomer.rut || ''} onChange={handleRutChange} error={formErrors.rut} />
                            <Input name="phone" label="Teléfono Contacto" type="tel" value={editingCustomer.phone || ''} onChange={handlePhoneChange} placeholder="+56 9 XXXX XXXX" />
                            <Input name="landline" label="Teléfono Fijo Contacto" type="tel" value={editingCustomer.landline || ''} onChange={handleLandlineChange} placeholder="+56 X XXXX XXXX" />
                            <Input name="email" label="Email Contacto" type="email" value={editingCustomer.email || ''} onChange={handleInputChange} containerClassName="md:col-span-2"/>
                        </div>
                    ) : (
                        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                                <Input name="name" label="Nombre Completo" value={editingCustomer.name || ''} onChange={handleInputChange} />
                                <Input name="rut" label="RUT" value={editingCustomer.rut || ''} onChange={handleRutChange} error={formErrors.rut} />
                                <DatePickerInput 
                                    label="Fecha de Nacimiento" 
                                    selected={parseDateString(editingCustomer.birthDate)} 
                                    onChange={handleDateChange} 
                                    showYearDropdown
                                    showMonthDropdown
                                    dropdownMode="select"
                                    yearDropdownItemNumber={100}
                                    scrollableYearDropdown
                                    maxDate={new Date()}
                                    minDate={new Date('1920-01-01')}
                                />
                                <Input name="phone" label="Teléfono Móvil" type="tel" value={editingCustomer.phone || ''} onChange={handlePhoneChange} />
                                <Input name="landline" label="Teléfono Fijo" type="tel" value={editingCustomer.landline || ''} onChange={handleLandlineChange} />
                                <Input name="email" label="Email" type="email" value={editingCustomer.email || ''} onChange={handleInputChange} />
                             </div>
                        </div>
                    )}
                </Modal>
            )}

            <ConfirmModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                onConfirm={confirmDeleteCustomer}
                title="Eliminar Cliente"
                message="¿Está seguro de que desea eliminar este cliente? Toda su información, incluyendo historial de recetas y compras, será eliminada permanentemente."
            />
        </>
    );
};

export default Customers;
