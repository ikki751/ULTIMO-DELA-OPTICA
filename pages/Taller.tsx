import React, { useState, useMemo, useEffect } from 'react';
import { LabOrder, Branch, LabOrderStatus } from '../types';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import DatePickerInput from '../components/ui/DatePickerInput';
import Button from '../components/ui/Button';
import { formatDateToString } from '../utils/formatter';
import Modal from '../components/ui/Modal';
import QrScanner from '../components/ui/QrScanner';


const statusOptions: LabOrderStatus[] = [
  'Trabajo aceptado',
  'Ingresado a pedidos',
  'Ingresado a pedidos de Rodenstock',
  'Ingresado a Pedidos de Mercavisión',
  'En espera de cristales de Mercavisión',
  'En espera de Cristales de Rodenstock',
  'En Montaje',
  'En Revisión',
  'Terminado',
  'Despachado'
];

interface TallerProps {
    labOrders: LabOrder[];
    onStatusChange: (orderId: string, newStatus: LabOrderStatus) => void;
    branches: Branch[];
    isMasterView?: boolean;
}

const Taller: React.FC<TallerProps> = ({ labOrders, onStatusChange, branches, isMasterView = false }) => {
    
    const [filters, setFilters] = useState({
        orderNumber: '',
        status: '',
        entryDate: null as Date | null,
        branchId: ''
    });
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);
    const [lastUpdatedId, setLastUpdatedId] = useState<string | null>(null);

    useEffect(() => {
        if (lastUpdatedId) {
            const timer = setTimeout(() => {
                setLastUpdatedId(null);
            }, 2000); // Hide the indicator after 2 seconds
            return () => clearTimeout(timer);
        }
    }, [lastUpdatedId]);

    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const handleDateChange = (date: Date | null) => {
        setFilters(prev => ({ ...prev, entryDate: date }));
    };

    const clearFilters = () => {
        setFilters({
            orderNumber: '',
            status: '',
            entryDate: null,
            branchId: ''
        });
    };

    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        // The order ID format is YYYYMMDD-xxxxxx, also accept mock data format
        if (/^\d{8}-\d{6}$/.test(decodedText) || decodedText.startsWith('lab-')) {
            setFilters(prev => ({ ...prev, orderNumber: decodedText }));
            setIsScannerOpen(false);
        } else {
            setScanError(`Código "${decodedText}" no es un número de orden válido.`);
        }
    };

    const handleStatusUpdate = (orderId: string, newStatus: LabOrderStatus) => {
        onStatusChange(orderId, newStatus);
        setLastUpdatedId(orderId);
    };

    const filteredLabOrders = useMemo(() => {
        return labOrders.filter(order => {
            const matchOrderNumber = filters.orderNumber
                ? order.id.toLowerCase().includes(filters.orderNumber.toLowerCase())
                : true;
            
            const matchStatus = filters.status
                ? order.status === filters.status
                : true;

            const matchDate = filters.entryDate
                ? order.orderDate === formatDateToString(filters.entryDate)
                : true;

            const matchBranch = filters.branchId
                ? order.branchId === filters.branchId
                : true;
            
            return matchOrderNumber && matchStatus && matchDate && matchBranch;
        });
    }, [labOrders, filters]);

    const getBranchName = (branchId: string): string => {
        return branches.find(b => b.id === branchId)?.name || 'N/A';
    };

    const getCurrentStatusDate = (order: LabOrder): string => {
        if (!order.statusHistory || order.statusHistory.length === 0) {
            return 'N/A';
        }
        // Find the most recent history entry that matches the order's current status
        const history = [...order.statusHistory].reverse();
        const lastEntryForCurrentStatus = history.find(h => h.status === order.status);
        return lastEntryForCurrentStatus ? new Date(lastEntryForCurrentStatus.date).toLocaleDateString('es-CL') : 'N/A';
    };

    const selectStyle = {
        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
        backgroundPosition: 'right 0.75rem center',
        backgroundSize: '1.25em 1.25em',
        backgroundRepeat: 'no-repeat',
    } as any;

    return (
        <>
        <Card title="Gestión de Taller">
             <div className="p-4 border-b bg-gray-50 mb-4 rounded-lg">
                <h4 className="font-semibold text-gray-700 mb-3">Filtros de Búsqueda</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                    <div className="relative">
                        <Input
                            label="Número de Orden"
                            name="orderNumber"
                            value={filters.orderNumber}
                            onChange={handleFilterChange}
                            placeholder="Buscar o escanear..."
                            containerClassName="pr-10"
                        />
                        <Button 
                            variant="ghost" 
                            className="!absolute right-0 bottom-0 !px-3 !py-2"
                            onClick={() => { setScanError(null); setIsScannerOpen(true); }}
                            aria-label="Escanear código de barras"
                        >
                            <i className="fa-solid fa-barcode text-2xl text-gray-500"></i>
                        </Button>
                    </div>
                    <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Estado del trabajo</label>
                        <select
                            name="status"
                            value={filters.status}
                            onChange={handleFilterChange}
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500"
                            style={selectStyle}
                        >
                            <option value="">Todos los estados</option>
                            {statusOptions.map(status => (
                                <option key={status} value={status}>{status}</option>
                            ))}
                        </select>
                    </div>
                    <DatePickerInput
                        label="Fecha de Ingreso"
                        selected={filters.entryDate}
                        onChange={handleDateChange}
                    />
                     {isMasterView && (
                        <div>
                            <label className="block text-base font-medium text-gray-600 mb-1">Local de Venta</label>
                            <select
                                name="branchId"
                                value={filters.branchId}
                                onChange={handleFilterChange}
                                className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500"
                                style={selectStyle}
                            >
                                <option value="">Todos los locales</option>
                                {branches.map(branch => (
                                    <option key={branch.id} value={branch.id}>{branch.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <Button variant="secondary" onClick={clearFilters}>
                        <i className="fa-solid fa-eraser mr-2"></i>
                        Limpiar
                    </Button>
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-base text-left text-gray-600">
                    <thead className="text-base text-gray-700 uppercase bg-gray-50">
                        <tr>
                            <th scope="col" className="px-6 py-3">Número de Orden</th>
                            <th scope="col" className="px-6 py-3">Fecha de Ingreso</th>
                            <th scope="col" className="px-6 py-3">Estado del trabajo</th>
                            <th scope="col" className="px-6 py-3">Fecha Estado Actual</th>
                            {isMasterView && <th scope="col" className="px-6 py-3">Local de Venta</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {filteredLabOrders.map((order) => (
                            <tr key={order.id} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-6 py-4 font-mono text-base">{order.id}</td>
                                <td className="px-6 py-4">{order.orderDate}</td>
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <select
                                            value={order.status}
                                            onChange={(e) => handleStatusUpdate(order.id, e.target.value as LabOrderStatus)}
                                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-white hover:bg-gray-50 text-gray-900 px-3 py-2 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500"
                                            style={selectStyle}
                                        >
                                            {statusOptions.map(status => (
                                                <option key={status} value={status}>{status}</option>
                                            ))}
                                        </select>
                                        {lastUpdatedId === order.id && (
                                            <span className="text-xs bg-green-100 text-green-700 font-semibold px-2 py-1 rounded-full whitespace-nowrap animate-fade-in-up">
                                                <i className="fa-solid fa-check mr-1"></i>
                                                Guardado
                                            </span>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4">{getCurrentStatusDate(order)}</td>
                                {isMasterView && <td className="px-6 py-4">{getBranchName(order.branchId)}</td>}
                            </tr>
                        ))}
                        {filteredLabOrders.length === 0 && (
                            <tr>
                                <td colSpan={isMasterView ? 5 : 4} className="text-center py-10 text-gray-500">No se encontraron órdenes que coincidan con los filtros.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
        <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Barras de la Orden">
            <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
        </Modal>
        </>
    );
};

export default Taller;
