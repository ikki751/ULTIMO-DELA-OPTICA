import React, { useState, useMemo, useEffect, useRef } from 'react';
import { CashSession, CashTransaction, User, Sale } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { formatCurrency } from '../utils/formatter';
import ImageViewerModal from '../components/ui/ImageViewerModal';
import { printHtml } from '../utils/print';

// --- SUB-COMPONENT: Expense Report Modal ---
const ExpenseReportModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    sessions: CashSession[];
    themeColor: string;
}> = ({ isOpen, onClose, sessions, themeColor }) => {
    const [period, setPeriod] = useState<'quarterly' | 'semiannually' | 'annually'>('quarterly');
    const [year, setYear] = useState(new Date().getFullYear());

    const allExpenses = useMemo(() => {
        return sessions
            .flatMap(s => s.transactions)
            .filter(t => t.type === 'Gasto')
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [sessions]);
    
    const filteredExpenses = useMemo(() => {
        return allExpenses.filter(expense => {
            const expenseDate = new Date(expense.timestamp);
            if (expenseDate.getFullYear() !== year) return false;

            const month = expenseDate.getMonth(); // 0-11
            switch (period) {
                case 'quarterly':
                    // This logic is simple, it just filters by the current quarter. A more complex UI could allow selecting a specific quarter.
                    const currentQuarter = Math.floor(new Date().getMonth() / 3);
                    const expenseQuarter = Math.floor(month / 3);
                    return expenseQuarter === currentQuarter;
                case 'semiannually':
                    const currentSemester = new Date().getMonth() < 6 ? 0 : 1;
                    const expenseSemester = month < 6 ? 0 : 1;
                    return expenseSemester === currentSemester;
                case 'annually':
                    return true;
                default:
                    return false;
            }
        });
    }, [allExpenses, period, year]);

    const handlePrint = () => {
        const periodText = { quarterly: 'Trimestral', semiannually: 'Semestral', annually: 'Anual' }[period];
        const title = `Informe de Gastos - ${periodText} ${year}`;
        
        const tableContent = filteredExpenses.map(e => `
            <tr>
                <td>${new Date(e.timestamp).toLocaleDateString('es-CL')}</td>
                <td>${e.supplierName || ''}</td>
                <td>${e.supplierRUT || ''}</td>
                <td>${e.description}</td>
                <td>${e.paymentMethod}</td>
                <td style="text-align: right;">${formatCurrency(Math.abs(e.amount))}</td>
            </tr>
        `).join('');

        const totalGastos = filteredExpenses.reduce((sum, e) => sum + Math.abs(e.amount), 0);

        const printContent = `
            <html>
                <head>
                    <title>${title}</title>
                    <style>
                        body { font-family: sans-serif; }
                        table { width: 100%; border-collapse: collapse; font-size: 12px; }
                        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                        th { background-color: #f2f2f2; }
                        h1 { font-size: 20px; }
                        .total { text-align: right; font-size: 14px; font-weight: bold; margin-top: 10px; }
                    </style>
                </head>
                <body>
                    <h1>${title}</h1>
                    <table>
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Proveedor</th>
                                <th>RUT</th>
                                <th>Artículo/Descripción</th>
                                <th>Medio de Pago</th>
                                <th style="text-align: right;">Total</th>
                            </tr>
                        </thead>
                        <tbody>${tableContent}</tbody>
                    </table>
                    <p class="total">Total Gastos: ${formatCurrency(totalGastos)}</p>
                </body>
            </html>
        `;
        printHtml(printContent);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Informe de Gastos" footer={
            <div className="flex justify-between w-full">
                <Button variant="secondary" onClick={onClose}>Cerrar</Button>
                <Button onClick={handlePrint} themeColor={themeColor} disabled={filteredExpenses.length === 0}>
                    <i className="fa-solid fa-print mr-2"></i>Imprimir Informe
                </Button>
            </div>
        }>
            <div className="space-y-4">
                <div className="flex items-end gap-4 p-3 bg-gray-100 rounded-lg">
                    <div>
                        <label className="text-xs font-semibold text-gray-500">Período</label>
                        <select value={period} onChange={e => setPeriod(e.target.value as any)} className="p-2 border rounded-md w-full">
                            <option value="quarterly">Trimestral</option>
                            <option value="semiannually">Semestral</option>
                            <option value="annually">Anual</option>
                        </select>
                    </div>
                     <div>
                        <label className="text-xs font-semibold text-gray-500">Año</label>
                        <select value={year} onChange={e => setYear(parseInt(e.target.value, 10))} className="p-2 border rounded-md w-full">
                            {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="max-h-96 overflow-y-auto">
                    <table className="w-full text-sm">
                         <thead className="text-xs text-gray-700 uppercase bg-gray-50 sticky top-0">
                            <tr>
                                <th className="px-4 py-2">Fecha</th>
                                <th className="px-4 py-2">Proveedor</th>
                                <th className="px-4 py-2">RUT</th>
                                <th className="px-4 py-2">Descripción</th>
                                <th className="px-4 py-2 text-right">Monto</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredExpenses.length > 0 ? filteredExpenses.map(expense => (
                                <tr key={expense.id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-2">{new Date(expense.timestamp).toLocaleDateString('es-CL')}</td>
                                    <td className="px-4 py-2">{expense.supplierName || '-'}</td>
                                    <td className="px-4 py-2 font-mono">{expense.supplierRUT || '-'}</td>
                                    <td className="px-4 py-2">{expense.description}</td>
                                    <td className="px-4 py-2 text-right font-semibold">{formatCurrency(Math.abs(expense.amount))}</td>
                                </tr>
                            )) : (
                                <tr><td colSpan={5} className="text-center py-8 text-gray-500">No hay gastos para el período seleccionado.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </Modal>
    );
};


interface ArqueoProps {
    sessions: CashSession[];
    setSessions: React.Dispatch<React.SetStateAction<CashSession[]>>;
    currentUser: User;
    themeColor: string;
    branchId: string;
    tenantId: string;
    sales: Sale[];
}

const SummaryRow = ({ label, value, colorClass = 'text-gray-800', isBold = false, indent = false }: { label: string, value: number, colorClass?: string, isBold?: boolean, indent?: boolean }) => (
    <div className={`flex justify-between items-baseline ${indent ? 'ml-4' : ''}`}>
        <span className={`text-sm ${isBold ? 'font-bold' : 'font-medium text-gray-600'}`}>{label}</span>
        <span className={`text-base font-mono ${isBold ? 'font-bold' : ''} ${colorClass}`}>{formatCurrency(value)}</span>
    </div>
);


const Arqueo: React.FC<ArqueoProps> = ({ sessions, setSessions, currentUser, themeColor, branchId, tenantId, sales }) => {
    const [isStartModalOpen, setIsStartModalOpen] = useState(false);
    const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
    const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);
    
    const [startAmount, setStartAmount] = useState('');
    const [closeAmount, setCloseAmount] = useState('');
    const [isCashCountConfirmed, setIsCashCountConfirmed] = useState(false);
    
    const initialTransactionState = {
        type: 'Gasto' as 'Gasto' | 'Retiro' | 'Ingreso Manual',
        amount: '',
        description: '',
        paymentMethod: 'Efectivo' as 'Efectivo' | 'Electrónico',
        supplierName: '',
        supplierRUT: '',
    };
    const [transactionDetails, setTransactionDetails] = useState(initialTransactionState);

    const [elapsedTime, setElapsedTime] = useState('00:00:00');
    const [timerStatus, setTimerStatus] = useState<'normal' | 'warning' | 'danger'>('normal');

    const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const [viewingImage, setViewingImage] = useState<string | null>(null);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const activeSession = useMemo(() => sessions.find(s => s.status === 'Activa'), [sessions]);

    useEffect(() => {
        if (activeSession) {
            const timer = setInterval(() => {
                const start = new Date(activeSession.startTime).getTime();
                const now = Date.now();
                const diff = now - start;

                const secondsTotal = Math.floor(diff / 1000);
                const hours = Math.floor(secondsTotal / 3600);
                const minutes = Math.floor((secondsTotal % 3600) / 60);
                const seconds = secondsTotal % 60;

                setElapsedTime(
                    `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
                );

                if (hours >= 12) {
                    setTimerStatus('danger');
                } else if (hours >= 8) {
                    setTimerStatus('warning');
                } else {
                    setTimerStatus('normal');
                }
            }, 1000);

            return () => clearInterval(timer);
        }
    }, [activeSession]);
    
    const startCamera = async () => {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                }
            } catch (err) {
                console.error("Error accessing camera: ", err);
                alert("No se pudo acceder a la cámara. Verifique los permisos del navegador.");
                setIsCameraModalOpen(false);
            }
        }
    };

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    };

    useEffect(() => {
        if (isCameraModalOpen) {
            startCamera();
        } else {
            stopCamera();
        }
        
        return () => {
            stopCamera();
        };
    }, [isCameraModalOpen]);

    const handleCapture = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const context = canvas.getContext('2d');
            if (context) {
                context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                setCapturedImage(dataUrl);
                setIsCameraModalOpen(false);
            }
        }
    };

    const timerStyles = {
        normal: { bg: 'bg-green-100', text: 'text-green-800' },
        warning: { bg: 'bg-yellow-100', text: 'text-yellow-800' },
        danger: { bg: 'bg-red-100', text: 'text-red-800' },
    };
    const currentTimerStyle = timerStyles[timerStatus];


    const handleStartSession = () => {
        const amount = parseFloat(startAmount);
        if (isNaN(amount) || amount < 0) {
            alert("Por favor, ingrese un monto inicial válido.");
            return;
        }

        const newSession: CashSession = {
            id: `session-${Date.now()}`,
            startTime: new Date().toISOString(),
            endTime: null,
            startUser: currentUser.name,
            endUser: null,
            startingCash: amount,
            systemEndingCash: 0,
            actualEndingCash: null,
            difference: 0,
            status: 'Activa',
            transactions: [{
                id: `trans-${Date.now()}`,
                timestamp: new Date().toISOString(),
                type: 'Inicial',
                amount: amount,
                user: currentUser.name,
                description: 'Fondo de caja inicial',
                paymentMethod: 'Efectivo',
            }],
            branchId: branchId,
            tenantId: tenantId,
        };

        setSessions(prev => [...prev, newSession]);
        setStartAmount('');
        setIsStartModalOpen(false);
    };
    
    const handleOpenTransactionModal = () => {
        setTransactionDetails(initialTransactionState);
        setCapturedImage(null);
        setIsTransactionModalOpen(true);
    };

    const handleAddTransaction = () => {
        const amount = parseFloat(transactionDetails.amount);
        if(isNaN(amount) || amount <= 0 || !transactionDetails.description) {
            alert("Por favor, complete el monto y el artículo/descripción.");
            return;
        }

        const newTransaction: CashTransaction = {
            id: `trans-${Date.now()}`,
            timestamp: new Date().toISOString(),
            type: transactionDetails.type,
            amount: transactionDetails.type === 'Ingreso Manual' ? amount : -amount,
            user: currentUser.name,
            description: transactionDetails.description,
            paymentMethod: transactionDetails.paymentMethod,
            receiptImage: capturedImage,
            supplierName: transactionDetails.type === 'Gasto' ? transactionDetails.supplierName : undefined,
            supplierRUT: transactionDetails.type === 'Gasto' ? transactionDetails.supplierRUT : undefined,
        };

        setSessions(prev => prev.map(s => s.id === activeSession!.id ? { ...s, transactions: [...s.transactions, newTransaction] } : s));
        setTransactionDetails(initialTransactionState);
        setCapturedImage(null);
        setIsTransactionModalOpen(false);
    };
    
    const summary = useMemo(() => {
        if (!activeSession) return null;

        const sessionStartTime = new Date(activeSession.startTime).getTime();
        const sessionSales = sales.filter(sale => {
            const saleTime = new Date(`${sale.date}T${sale.time || '00:00'}`).getTime();
            return saleTime >= sessionStartTime;
        });

        const salesByMethod = {
            'Efectivo': 0,
            'Tarjeta de Débito': 0,
            'Tarjeta de Crédito': 0,
            'Transferencia Bancaria': 0,
        };

        sessionSales.forEach(sale => {
            sale.payments.forEach(payment => {
                if (salesByMethod.hasOwnProperty(payment.method)) {
                    salesByMethod[payment.method] += payment.amount;
                }
            });
        });

        const totalElectronicSales = salesByMethod['Tarjeta de Débito'] + salesByMethod['Tarjeta de Crédito'] + salesByMethod['Transferencia Bancaria'];
        const totalSales = totalElectronicSales + salesByMethod['Efectivo'];

        const manualIncomeCash = activeSession.transactions
            .filter(t => t.type === 'Ingreso Manual' && (t.paymentMethod === 'Efectivo' || !t.paymentMethod))
            .reduce((sum, t) => sum + t.amount, 0);
            
        const manualIncomeElectronic = activeSession.transactions
            .filter(t => t.type === 'Ingreso Manual' && t.paymentMethod === 'Electrónico')
            .reduce((sum, t) => sum + t.amount, 0);

        const expensesCash = activeSession.transactions
            .filter(t => (t.type === 'Gasto' || t.type === 'Retiro') && (t.paymentMethod === 'Efectivo' || !t.paymentMethod))
            .reduce((sum, t) => sum + t.amount, 0); // amount is already negative

        const expensesElectronic = activeSession.transactions
            .filter(t => (t.type === 'Gasto' || t.type === 'Retiro') && t.paymentMethod === 'Electrónico')
            .reduce((sum, t) => sum + t.amount, 0);

        const totalCashIn = salesByMethod['Efectivo'] + manualIncomeCash;
        const totalCashOut = expensesCash;
        const systemCashTotal = activeSession.startingCash + totalCashIn + totalCashOut;

        return {
            salesByMethod,
            totalElectronicSales,
            totalSales,
            manualIncomeCash,
            manualIncomeElectronic,
            expensesCash,
            expensesElectronic,
            systemCashTotal,
        };
    }, [activeSession, sales]);


    const handleCloseSession = () => {
        if (!isCashCountConfirmed) {
            alert("Debe confirmar que ha contado el dinero en efectivo antes de cerrar la caja.");
            return;
        }
        
        const countedAmount = parseFloat(closeAmount);
        if(isNaN(countedAmount) || countedAmount < 0 || !summary) {
            alert("Por favor, ingrese un monto de cierre válido.");
            return;
        }

        setSessions(prev => prev.map(s => s.id === activeSession!.id ? { 
            ...s, 
            status: 'Cerrada',
            endTime: new Date().toISOString(),
            endUser: currentUser.name,
            systemEndingCash: summary.systemCashTotal,
            actualEndingCash: countedAmount,
            difference: countedAmount - summary.systemCashTotal,
        } : s));
        
        setCloseAmount('');
        setIsCashCountConfirmed(false);
        setIsCloseModalOpen(false);
    };
    
    if (!activeSession) {
        return (
            <Card title="Arqueo de Caja">
                <div className="text-center py-10">
                    <p className="text-xl text-gray-500 mb-4">No hay ninguna sesión de caja activa.</p>
                    <Button size="lg" onClick={() => setIsStartModalOpen(true)} themeColor={themeColor}>
                        <i className="fa-solid fa-play mr-2"></i>
                        Apertura de Caja
                    </Button>
                </div>
                 <Modal isOpen={isStartModalOpen} onClose={() => setIsStartModalOpen(false)} title="Apertura de Caja" footer={
                    <div className="flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setIsStartModalOpen(false)}>Cancelar</Button>
                        <Button onClick={handleStartSession} themeColor={themeColor}>Iniciar Caja</Button>
                    </div>
                 }>
                    <div className="space-y-4">
                        <div className="text-center p-3 bg-gray-100 rounded-lg">
                            <p className="font-semibold text-lg text-gray-800">
                                {new Date().toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            </p>
                            <p className="text-sm text-gray-500">Fecha de Apertura</p>
                        </div>
                        <Input 
                            label="Monto Inicial en Caja" 
                            type="number" 
                            value={startAmount} 
                            onChange={e => setStartAmount(e.target.value)} 
                            icon={<i className="fa-solid fa-dollar-sign"></i>} 
                        />
                    </div>
                </Modal>
            </Card>
        );
    }

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <Card title={`Sesión de Caja Activa - Iniciada por ${activeSession.startUser}`}>
                        <div className="flex justify-between items-center mb-4 p-3 rounded-lg bg-gray-50 border">
                            <div>
                                <p className="text-base font-medium text-gray-500">Tiempo Transcurrido</p>
                                <p className={`text-2xl font-bold font-mono ${currentTimerStyle.text}`}>{elapsedTime}</p>
                            </div>
                            <div className="flex gap-2 flex-wrap">
                                <Button onClick={() => setIsReportModalOpen(true)} variant="secondary">
                                    <i className="fa-solid fa-file-alt mr-2"></i>Informe de Gastos
                                </Button>
                                <Button onClick={handleOpenTransactionModal}>
                                    <i className="fa-solid fa-exchange-alt mr-2"></i>Nueva Transacción
                                </Button>
                                <Button onClick={() => setIsCloseModalOpen(true)} variant="danger">
                                    <i className="fa-solid fa-stop-circle mr-2"></i>Cerrar Caja
                                </Button>
                            </div>
                        </div>
                        <div>
                            <h3 className="font-bold text-lg mb-2">Transacciones de la Sesión</h3>
                            <div className="max-h-96 overflow-y-auto pr-2 space-y-2">
                                {[...activeSession.transactions].reverse().map(t => (
                                    <div key={t.id} className={`p-3 rounded-md border-l-4 ${t.amount >= 0 ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'}`}>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    {t.receiptImage && (
                                                        <button onClick={() => setViewingImage(t.receiptImage!)} title="Ver comprobante" className="text-blue-600 hover:text-blue-800">
                                                            <i className="fa-solid fa-receipt"></i>
                                                        </button>
                                                    )}
                                                    <p className="font-semibold">{t.description}</p>
                                                </div>
                                                 <p className="text-xs text-gray-500">{new Date(t.timestamp).toLocaleTimeString()} por {t.user} - {t.paymentMethod}</p>
                                                  {t.type === 'Gasto' && (t.supplierName || t.supplierRUT) && (
                                                    <p className="text-xs text-gray-500">Proveedor: {t.supplierName} ({t.supplierRUT})</p>
                                                  )}
                                            </div>
                                            <p className={`font-bold ${t.amount >= 0 ? 'text-green-700' : 'text-red-700'}`}>{formatCurrency(t.amount)}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Card>
                </div>
                
                {summary && (
                    <Card title="Resumen en Tiempo Real">
                        <div className="space-y-3">
                            <SummaryRow label="Fondo Inicial" value={activeSession.startingCash} isBold />
                            <div className="my-2 border-t"></div>
                            <SummaryRow label="Ventas en Efectivo" value={summary.salesByMethod['Efectivo']} colorClass="text-green-600" indent/>
                            <SummaryRow label="Ingresos Manuales (Efectivo)" value={summary.manualIncomeCash} colorClass="text-green-600" indent/>
                            <SummaryRow label="Gastos (Efectivo)" value={summary.expensesCash} colorClass="text-red-600" indent/>
                            <div className="my-2 border-t"></div>
                            <SummaryRow label="Total Efectivo en Caja (Sistema)" value={summary.systemCashTotal} isBold colorClass="text-blue-600" />
                            <div className="my-3 border-t-2 border-dashed"></div>
                            <SummaryRow label="Ventas Electrónicas" value={summary.totalElectronicSales} />
                            <SummaryRow label="Ingresos Electrónicos" value={summary.manualIncomeElectronic} />
                            <SummaryRow label="Gastos Electrónicos" value={summary.expensesElectronic} />
                            <div className="my-2 border-t"></div>
                            <SummaryRow label="Total Ventas (Todos los Medios)" value={summary.totalSales} isBold />
                        </div>
                    </Card>
                )}
            </div>

            <Modal isOpen={isTransactionModalOpen} onClose={() => setIsTransactionModalOpen(false)} title="Registrar Transacción Manual" footer={
                 <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={() => setIsTransactionModalOpen(false)}>Cancelar</Button>
                    <Button onClick={handleAddTransaction} themeColor={themeColor}>Registrar</Button>
                </div>
            }>
                <div className="space-y-4">
                     <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Tipo de Transacción</label>
                        <select value={transactionDetails.type} onChange={e => setTransactionDetails(p => ({...p, type: e.target.value as any, supplierName: '', supplierRUT: ''}))} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                            <option value="Gasto">Gasto (Ej: Insumos)</option>
                            <option value="Retiro">Retiro de Caja</option>
                            <option value="Ingreso Manual">Ingreso Manual</option>
                        </select>
                    </div>
                     {transactionDetails.type === 'Gasto' && (
                        <>
                            <Input label="Nombre Proveedor" value={transactionDetails.supplierName} onChange={e => setTransactionDetails(p => ({...p, supplierName: e.target.value}))} />
                            <Input label="RUT Proveedor" value={transactionDetails.supplierRUT} onChange={e => setTransactionDetails(p => ({...p, supplierRUT: e.target.value}))} />
                        </>
                    )}
                    <Input label="Monto" type="number" value={transactionDetails.amount} onChange={e => setTransactionDetails(p => ({...p, amount: e.target.value}))} />
                    <Input label={transactionDetails.type === 'Gasto' ? "Artículo Comprado" : "Descripción"} value={transactionDetails.description} onChange={e => setTransactionDetails(p => ({...p, description: e.target.value}))} />
                    <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Medio de Pago</label>
                        <select value={transactionDetails.paymentMethod} onChange={e => setTransactionDetails(p => ({...p, paymentMethod: e.target.value as any}))} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                            <option value="Efectivo">Efectivo</option>
                            <option value="Electrónico">Electrónico (Ej: Tarjeta)</option>
                        </select>
                    </div>
                    {transactionDetails.type === 'Gasto' && (
                        <div className="p-3 bg-gray-50 rounded-lg border">
                            <label className="block text-base font-medium text-gray-600 mb-2">Comprobante (Opcional)</label>
                            {capturedImage ? (
                                <div className="flex items-center gap-3 animate-fade-in">
                                    <img src={capturedImage} alt="Comprobante capturado" className="h-16 w-16 object-cover rounded-md border" />
                                    <div className="flex-grow">
                                        <p className="text-sm font-semibold text-green-700">Imagen capturada.</p>
                                        <button onClick={() => setCapturedImage(null)} className="text-xs text-red-600 hover:underline">Quitar imagen</button>
                                    </div>
                                </div>
                            ) : (
                                <Button variant="secondary" onClick={() => setIsCameraModalOpen(true)} className="w-full">
                                    <i className="fa-solid fa-camera mr-2"></i>Tomar Foto a la Boleta
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            </Modal>
            
            <Modal isOpen={isCloseModalOpen} onClose={() => { setIsCloseModalOpen(false); setIsCashCountConfirmed(false); }} title="Cierre de Caja" footer={
                <div className="flex justify-end gap-2 w-full">
                    <Button variant="secondary" onClick={() => { setIsCloseModalOpen(false); setIsCashCountConfirmed(false); }}>Cancelar</Button>
                    <Button onClick={handleCloseSession} themeColor={themeColor} disabled={!isCashCountConfirmed}>
                        Confirmar Cierre de Caja
                    </Button>
                </div>
            }>
                <div className="space-y-4">
                    <p>Ingrese el monto total de dinero en efectivo contado en la caja.</p>
                    <Input 
                        label="Monto Contado en Efectivo" 
                        type="number" 
                        value={closeAmount} 
                        onChange={e => setCloseAmount(e.target.value)}
                        icon={<i className="fa-solid fa-dollar-sign"></i>}
                    />
                    <div className="flex items-center space-x-2 mt-4 p-3 bg-yellow-50 rounded-md">
                        <input
                            id="confirmCashCount"
                            type="checkbox"
                            checked={isCashCountConfirmed}
                            onChange={(e) => setIsCashCountConfirmed(e.target.checked)}
                            className="h-5 w-5 rounded border-gray-300 focus:ring-blue-500"
                            style={{ accentColor: themeColor }}
                        />
                        <label htmlFor="confirmCashCount" className="text-sm font-medium text-yellow-800">
                            Confirmo que he contado físicamente el dinero y que el monto ingresado es correcto.
                        </label>
                    </div>
                </div>
            </Modal>

             <Modal isOpen={isCameraModalOpen} onClose={() => setIsCameraModalOpen(false)} title="Capturar Comprobante" footer={
                <div className="flex justify-between w-full">
                    <Button variant="secondary" onClick={() => setIsCameraModalOpen(false)}>Cancelar</Button>
                    <Button onClick={handleCapture} themeColor={themeColor}><i className="fa-solid fa-camera mr-2"></i>Capturar</Button>
                </div>
            }>
                <div className="bg-black rounded-lg overflow-hidden">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-auto"></video>
                    <canvas ref={canvasRef} className="hidden"></canvas>
                </div>
            </Modal>

            {viewingImage && <ImageViewerModal imageUrl={viewingImage} onClose={() => setViewingImage(null)} />}

            {isReportModalOpen && (
                <ExpenseReportModal
                    isOpen={isReportModalOpen}
                    onClose={() => setIsReportModalOpen(false)}
                    sessions={sessions}
                    themeColor={themeColor}
                />
            )}
        </>
    );
};

export default Arqueo;