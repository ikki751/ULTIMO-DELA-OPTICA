import React, { useState, useMemo, useEffect } from 'react';
import { Sale, Customer, Payment, PaymentMethod } from '../types';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import QrScanner from '../components/ui/QrScanner';
import { formatCurrency } from '../utils/formatter';

interface CollectBalanceProps {
    sales: Sale[];
    customers: Customer[];
    onBalancePayment: (saleId: string, paymentDetails: Omit<Payment, 'date' | 'time' | 'user'>) => void;
    themeColor: string;
    initialSearchData?: { saleId: string };
}

const CollectBalance: React.FC<CollectBalanceProps> = ({ sales, customers, onBalancePayment, themeColor, initialSearchData }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);

    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
    
    const salesWithBalance = useMemo(() => {
        return sales
            .filter(s => s.balanceDue > 0)
            .sort((a, b) => new Date(`${b.date}T${b.time}`).getTime() - new Date(`${a.date}T${a.time}`).getTime());
    }, [sales]);
    
    useEffect(() => {
        if (initialSearchData?.saleId) {
            setSearchQuery(initialSearchData.saleId);
        }
    }, [initialSearchData]);

    const filteredResults = useMemo(() => {
        if (!searchQuery.trim()) {
            return salesWithBalance;
        }
        const cleanedQuery = searchQuery.trim().toLowerCase().replace(/[.-]/g, '');
        return salesWithBalance.filter(s => {
            const customer = customers.find(c => c.id === s.customerId);
            const customerRut = customer?.rut.replace(/[.-]/g, '');

            return s.id.toLowerCase().includes(cleanedQuery) ||
                   s.customerName.toLowerCase().includes(cleanedQuery) || 
                   (customerRut && customerRut.includes(cleanedQuery));
        });
    }, [searchQuery, salesWithBalance, customers]);

    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        setSearchQuery(decodedText);
        setIsScannerOpen(false);
    };

    const handleOpenPaymentModal = (sale: Sale) => {
        setSelectedSale(sale);
        setPaymentAmount(sale.balanceDue.toString());
        setPaymentMethod('Efectivo');
        setIsPaymentModalOpen(true);
    };

    const handleConfirmPayment = () => {
        if (!selectedSale) return;
        
        const amount = parseFloat(paymentAmount);
        if (isNaN(amount) || amount <= 0 || amount > selectedSale.balanceDue) {
            alert(`El monto a pagar debe ser mayor que 0 y no puede exceder el saldo pendiente de ${formatCurrency(selectedSale.balanceDue)}.`);
            return;
        }

        onBalancePayment(selectedSale.id, {
            amount,
            method: paymentMethod,
        });

        // Close modal and clear state
        setIsPaymentModalOpen(false);
        setSelectedSale(null);
        setSearchQuery('');
    };

    return (
        <>
            <Card title="Cobrar Saldos Pendientes">
                <div className="flex flex-col md:flex-row gap-4 mb-6 p-4 border rounded-lg bg-gray-50 items-end">
                    <Input
                        label="Buscar por N° de Orden, Cliente o RUT"
                        placeholder="Escriba para buscar..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        containerClassName="flex-grow"
                    />
                    <div className="flex items-end gap-2 w-full md:w-auto">
                        <Button onClick={() => { setScanError(null); setIsScannerOpen(true); }} variant="secondary" className="w-full">
                            <i className="fa-solid fa-barcode mr-2"></i>Escanear Orden
                        </Button>
                    </div>
                </div>

                <div className="space-y-4">
                    {filteredResults.length > 0 ? (
                        filteredResults.map(sale => {
                            // Find the last payment (most recent date and time)
                            const lastPayment = sale.payments.length > 0
                                ? [...sale.payments].sort((a, b) => {
                                    // Combine date and time for accurate sorting
                                    const dateA = new Date(`${a.date}T${a.time || '00:00'}`);
                                    const dateB = new Date(`${b.date}T${b.time || '00:00'}`);
                                    return dateB.getTime() - dateA.getTime();
                                })[0]
                                : null;
                            
                            return (
                                <div key={sale.id} className="p-4 border bg-white rounded-lg shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                    <div>
                                        <div className="flex items-center gap-4 text-sm text-gray-500">
                                            <p className="font-mono">ID: {sale.id}</p>
                                            <p>
                                                <i className="fa-solid fa-calendar-day mr-1"></i>
                                                Fecha Venta: {sale.date}
                                            </p>
                                        </div>
                                        <p className="font-bold text-lg text-gray-800 mt-1">{sale.customerName}</p>
                                        
                                        {lastPayment && (
                                            <p className="text-xs text-gray-500 mt-1">
                                                <i className="fa-solid fa-clock-rotate-left mr-2"></i>
                                                Último movimiento: {new Date(`${lastPayment.date}T${lastPayment.time || '00:00'}`).toLocaleString('es-CL')}
                                            </p>
                                        )}
                                        
                                        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm mt-2">
                                            <span>Total: <span className="font-semibold">{formatCurrency(sale.total)}</span></span>
                                            <span className="text-green-600">Pagado: <span className="font-semibold">{formatCurrency(sale.total - sale.balanceDue)}</span></span>
                                            <span className="text-red-600">Saldo: <span className="font-semibold">{formatCurrency(sale.balanceDue)}</span></span>
                                        </div>
                                    </div>
                                    <Button onClick={() => handleOpenPaymentModal(sale)} themeColor={themeColor}>
                                        Pagar Saldo
                                    </Button>
                                </div>
                            );
                        })
                    ) : (
                        <p className="text-center text-gray-500 py-10">
                            {searchQuery ? 'No se encontraron ventas con saldo pendiente que coincidan con su búsqueda.' : 'No hay ventas con saldos pendientes.'}
                        </p>
                    )}
                </div>
            </Card>

            <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Orden">
                <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
            </Modal>

            {selectedSale && (
                <Modal 
                    isOpen={isPaymentModalOpen} 
                    onClose={() => setIsPaymentModalOpen(false)} 
                    title={`Pagar Saldo de Venta #${selectedSale.id}`}
                    footer={
                        <div className="flex justify-end gap-2 w-full">
                            <Button variant="secondary" onClick={() => setIsPaymentModalOpen(false)}>Cancelar</Button>
                            <Button onClick={handleConfirmPayment} themeColor={themeColor}>Confirmar Pago</Button>
                        </div>
                    }
                >
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-100 rounded-lg text-center">
                            <p className="text-lg text-gray-600">Saldo Pendiente Actual:</p>
                            <p className="text-3xl font-bold text-red-600">{formatCurrency(selectedSale.balanceDue)}</p>
                        </div>
                        <Input 
                            label="Monto a Pagar"
                            type="number"
                            value={paymentAmount}
                            onChange={e => setPaymentAmount(e.target.value)}
                            icon={<i className="fa-solid fa-dollar-sign"></i>}
                        />
                        <div>
                            <label className="block text-base font-medium text-gray-600 mb-1">Método de Pago</label>
                            <select
                                value={paymentMethod}
                                onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                                className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500"
                                style={{
                                    backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                    backgroundPosition: 'right 0.75rem center',
                                    backgroundSize: '1.25em 1.25em',
                                    backgroundRepeat: 'no-repeat'
                                }}
                            >
                                <option value="Efectivo">Efectivo</option>
                                <option value="Tarjeta de Débito">Tarjeta de Débito</option>
                                <option value="Tarjeta de Crédito">Tarjeta de Crédito</option>
                                <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                            </select>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
};

export default CollectBalance;