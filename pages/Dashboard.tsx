
import React, { useMemo, useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import { hexToRgba } from '../utils/colorUtils';
import { formatCurrency, formatRelativeTime, parseDateString, formatDateToString } from '../utils/formatter';
import { Sale, Appointment, RecentActivityItem, CashSession, PriceMatrix, Announcement, PurchaseInvoice, Supplier, InventoryProduct, User, Claim } from '../types';
import DatePickerInput from '../components/ui/DatePickerInput';
import InfoTooltip from '../components/ui/InfoTooltip';
import Button from '../components/ui/Button';
import { InventoryData, GridData, CellData } from './inventory/types';
import LowStockModal, { LowStockItem } from '../components/modals/LowStockModal';
import ExpiringItemsModal, { ExpiringItem } from '../components/modals/ExpiringItemsModal';
import OpticalMarket from '../components/dashboard/OpticalMarket';
import { startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameYear, format, getDay, startOfYear, endOfYear, eachMonthOfInterval, getQuarter } from 'date-fns';
import { es } from 'date-fns/locale';


// --- SUB-COMPONENT: StatCard (for Summary tab) ---
const StatCard = ({ title, value, icon, isCurrency = false, change, changeType, themeColor, onClick }: { title: string, value: string | number, icon: React.ReactNode, isCurrency?: boolean, change?: string, changeType?: 'increase' | 'decrease', themeColor: string, onClick?: () => void }) => {
    const cardContent = (
        <>
            <div className="flex items-center">
                <div className="p-3 rounded-full mr-4" style={{ backgroundColor: hexToRgba(themeColor, 0.1), color: themeColor }}>
                    {icon}
                </div>
                <div>
                    <p className="text-sm font-medium text-gray-600">{title}</p>
                    <p className="text-3xl font-bold text-gray-800">{isCurrency && typeof value === 'number' ? formatCurrency(value) : value}</p>
                </div>
            </div>
            {change && changeType && (
            <div className="mt-2 text-base">
                <span className={changeType === 'increase' ? 'text-green-500' : 'text-red-500'}>
                {change}
                </span>
                <span className="text-gray-500"> vs mes anterior</span>
            </div>
            )}
        </>
    );

    if (onClick) {
        return (
            <div
                onClick={onClick}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
                role="button"
                tabIndex={0}
                className="h-full"
            >
                <div className="h-full bg-white p-5 rounded-xl shadow-sm border border-gray-100 transition-all duration-200 ease-in-out cursor-pointer hover:shadow-lg hover:-translate-y-1 hover:border-blue-200">
                    {cardContent}
                </div>
            </div>
        );
    }

    return <Card className="h-full">{cardContent}</Card>;
};

// --- SUB-COMPONENT: SalesPerformanceWidget ---
const SalesPerformanceWidget = ({ sales, themeColor }: { sales: Sale[]; themeColor: string }) => {
    const [viewMode, setViewMode] = useState<'month' | 'year'>('month');
    const today = new Date();

    // --- Calculations for Month View ---
    const monthStats = useMemo(() => {
        const start = startOfMonth(today);
        const end = endOfMonth(today);
        const days = eachDayOfInterval({ start, end });
        
        const salesByDayMap = new Map<string, number>();
        // Day of week stats (0=Sun, 1=Mon...)
        const salesByDayOfWeek = Array(7).fill(0);

        sales.forEach(sale => {
            const saleDate = parseDateString(sale.date);
            if (saleDate && isSameMonth(saleDate, today) && isSameYear(saleDate, today)) {
                const dateStr = formatDateToString(saleDate);
                const currentTotal = salesByDayMap.get(dateStr) || 0;
                salesByDayMap.set(dateStr, currentTotal + sale.total);
                
                const dayIndex = getDay(saleDate);
                salesByDayOfWeek[dayIndex] += sale.total;
            }
        });

        const chartData = days.map(day => {
            const dateStr = formatDateToString(day);
            return {
                label: format(day, 'd', { locale: es }), // Day number
                fullLabel: format(day, 'EEEE d', { locale: es }),
                value: salesByDayMap.get(dateStr) || 0
            };
        });

        const totalMonth = Array.from(salesByDayMap.values()).reduce((a, b) => a + b, 0);
        
        // Find best day of week
        const maxDayIndex = salesByDayOfWeek.indexOf(Math.max(...salesByDayOfWeek));
        const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const bestDayName = totalMonth > 0 ? dayNames[maxDayIndex] : 'N/A';

        return { chartData, totalMonth, bestDayName };
    }, [sales, today]);

    // --- Calculations for Year View ---
    const yearStats = useMemo(() => {
        const start = startOfYear(today);
        const end = endOfYear(today);
        const months = eachMonthOfInterval({ start, end });

        const salesByMonth = Array(12).fill(0);
        const salesByQuarter = Array(4).fill(0);

        sales.forEach(sale => {
            const saleDate = parseDateString(sale.date);
            if (saleDate && isSameYear(saleDate, today)) {
                const monthIndex = saleDate.getMonth();
                salesByMonth[monthIndex] += sale.total;

                const quarterIndex = getQuarter(saleDate) - 1; // 0-3
                salesByQuarter[quarterIndex] += sale.total;
            }
        });

        const chartData = months.map((month, index) => ({
            label: format(month, 'MMM', { locale: es }),
            fullLabel: format(month, 'MMMM', { locale: es }),
            value: salesByMonth[index]
        }));

        const totalYear = salesByMonth.reduce((a, b) => a + b, 0);

        // Best/Worst Month
        const maxMonthVal = Math.max(...salesByMonth);
        const minMonthVal = Math.min(...salesByMonth.filter(v => v > 0)); // Filter 0 to find worst *active* month, or just min if all 0
        const bestMonthIdx = salesByMonth.indexOf(maxMonthVal);
        const worstMonthIdx = salesByMonth.indexOf(minMonthVal === Infinity ? 0 : minMonthVal);
        
        // Best/Worst Quarter
        const maxQVal = Math.max(...salesByQuarter);
        const minQVal = Math.min(...salesByQuarter.filter(v => v > 0));
        const bestQIdx = salesByQuarter.indexOf(maxQVal);
        const worstQIdx = salesByQuarter.indexOf(minQVal === Infinity ? 0 : minQVal);

        return {
            chartData,
            totalYear,
            bestMonth: totalYear > 0 ? format(new Date(today.getFullYear(), bestMonthIdx), 'MMMM', { locale: es }) : 'N/A',
            worstMonth: totalYear > 0 ? format(new Date(today.getFullYear(), worstMonthIdx), 'MMMM', { locale: es }) : 'N/A',
            bestQuarter: totalYear > 0 ? `Trimestre ${bestQIdx + 1}` : 'N/A',
            worstQuarter: totalYear > 0 ? `Trimestre ${worstQIdx + 1}` : 'N/A',
        };
    }, [sales, today]);

    const currentData = viewMode === 'month' ? monthStats : yearStats;
    const maxBarValue = Math.max(...currentData.chartData.map(d => d.value), 1);

    return (
        <Card 
            title={viewMode === 'month' ? "Ventas diarias del mes (resumen)" : "Ventas mensuales del año"}
            actions={
                <div className="flex bg-gray-100 rounded-lg p-1">
                    <button
                        onClick={() => setViewMode('month')}
                        className={`px-3 py-1 text-xs font-bold rounded transition-colors ${viewMode === 'month' ? 'bg-white shadow text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}
                    >
                        Mes Actual
                    </button>
                    <button
                        onClick={() => setViewMode('year')}
                        className={`px-3 py-1 text-xs font-bold rounded transition-colors ${viewMode === 'year' ? 'bg-white shadow text-gray-800' : 'text-gray-500 hover:bg-gray-200'}`}
                    >
                        Ventas diarias Año
                    </button>
                </div>
            }
        >
            <div className="mb-6">
                <p className="text-sm text-gray-500 uppercase tracking-wide">Total Ventas {viewMode === 'month' ? 'Mes' : 'Año'}</p>
                <p className="text-3xl font-bold text-gray-800">{formatCurrency(viewMode === 'month' ? monthStats.totalMonth : yearStats.totalYear)}</p>
            </div>

            {/* Chart Visualization */}
            <div className="flex items-end space-x-1 h-48 mb-6 pt-6 border-t border-gray-100 relative">
                {currentData.chartData.map((data, index) => (
                    <div key={index} className="flex-1 flex flex-col items-center justify-end group relative">
                        {/* Tooltip */}
                        <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center bg-gray-800 text-white text-xs rounded py-1 px-2 z-10 whitespace-nowrap pointer-events-none">
                            <span className="font-bold">{data.fullLabel}</span>
                            <span>{formatCurrency(data.value)}</span>
                            <div className="w-2 h-2 bg-gray-800 rotate-45 absolute -bottom-1"></div>
                        </div>
                        
                        <div
                            className="w-full mx-0.5 rounded-t-sm hover:brightness-90 transition-all duration-500"
                            style={{ 
                                height: `${(data.value / maxBarValue) * 100}%`, 
                                backgroundColor: data.value > 0 ? themeColor : '#e5e7eb',
                                minHeight: data.value > 0 ? '4px' : '1px'
                            }}
                        ></div>
                        {/* Labels: Show fewer labels if there are many items (days), all labels if few (months) */}
                        {(viewMode === 'year' || index % 3 === 0) && (
                            <p className="mt-1 text-[10px] text-gray-400 uppercase truncate w-full text-center">
                                {data.label}
                            </p>
                        )}
                    </div>
                ))}
            </div>

            {/* Statistics Grid */}
            <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-200">
                {viewMode === 'month' ? (
                    <>
                        <div className="col-span-2 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-gray-500 uppercase">Día con más ventas</p>
                                <p className="text-lg font-semibold text-gray-800 capitalize">{monthStats.bestDayName}</p>
                            </div>
                            <div className="p-2 bg-blue-100 text-blue-600 rounded-full">
                                <i className="fa-solid fa-calendar-day"></i>
                            </div>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="p-2 bg-white rounded border shadow-sm">
                            <p className="text-[10px] font-bold text-green-600 uppercase">Mejor Mes</p>
                            <p className="text-sm font-bold text-gray-800 capitalize truncate" title={yearStats.bestMonth}>{yearStats.bestMonth}</p>
                        </div>
                        <div className="p-2 bg-white rounded border shadow-sm">
                            <p className="text-[10px] font-bold text-green-600 uppercase">Mejor Trimestre</p>
                            <p className="text-sm font-bold text-gray-800 capitalize">{yearStats.bestQuarter}</p>
                        </div>
                        <div className="p-2 bg-white rounded border shadow-sm">
                            <p className="text-[10px] font-bold text-red-500 uppercase">Peor Mes</p>
                            <p className="text-sm font-bold text-gray-800 capitalize truncate" title={yearStats.worstMonth}>{yearStats.worstMonth}</p>
                        </div>
                        <div className="p-2 bg-white rounded border shadow-sm">
                            <p className="text-[10px] font-bold text-red-500 uppercase">Peor Trimestre</p>
                            <p className="text-sm font-bold text-gray-800 capitalize">{yearStats.worstQuarter}</p>
                        </div>
                    </>
                )}
            </div>
        </Card>
    );
};

// --- SUB-COMPONENT: RecentActivity (for Summary tab) ---
const RecentActivity = ({ sales, appointments, onNavigate }: { sales: Sale[]; appointments: Appointment[], onNavigate: (page: string, data?:any) => void; }) => {
    const combinedActivities = useMemo(() => {
        const saleActivities: RecentActivityItem[] = sales.map(s => ({
            id: s.id,
            type: 'sale',
            icon: <i className="fa-solid fa-dollar-sign text-green-500"></i>,
            iconBgClass: 'bg-green-100',
            text: `Venta a ${s.customerName} por ${formatCurrency(s.total)}.`,
            time: formatRelativeTime(`${s.date}T${s.time}:00`),
            timestamp: `${s.date}T${s.time}:00`
        }));

        const apptActivities: RecentActivityItem[] = appointments.map(a => ({
            id: a.id,
            type: 'appointment',
            icon: <i className="fa-solid fa-calendar-check text-blue-500"></i>,
            iconBgClass: 'bg-blue-100',
            text: `Cita agendada para ${a.patientName}.`,
            time: formatRelativeTime(`${a.date}T${a.time}:00`),
            timestamp: `${a.date}T${a.time}:00`
        }));
        
        return [...saleActivities, ...apptActivities]
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, 5);
    }, [sales, appointments]);
    
    return (
        <Card title="Actividad Reciente">
            <div className="space-y-4">
                {combinedActivities.length > 0 ? combinedActivities.map((act) => (
                    <div key={act.id} className="flex items-center">
                        <div className="w-8 text-center mr-3">{act.icon}</div>
                        <div className="flex-1">
                            <p className="text-base font-medium text-gray-700">{act.text}</p>
                            <p className="text-base text-gray-400">{act.time}</p>
                        </div>
                    </div>
                )) : (
                    <p className="text-center text-gray-500 py-8">No hay actividad reciente.</p>
                )}
            </div>
        </Card>
    )
}

// --- SUB-COMPONENT: KpiCard (for Analysis tab) ---
const KpiCard: React.FC<{ title: string; value: string; tooltip: string; icon: React.ReactNode; color: string; }> = ({ title, value, tooltip, icon, color }) => (
    <div className="p-4 bg-white rounded-xl shadow-md flex-1">
        <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-gray-500">{title}</h3>
            <InfoTooltip text={tooltip} />
        </div>
        <div className="flex items-center mt-2">
            <div className="p-2 rounded-full mr-3 text-xl" style={{ backgroundColor: hexToRgba(color, 0.1), color }}>
                {icon}
            </div>
            <p className="text-3xl font-bold text-gray-800">{value}</p>
        </div>
    </div>
);

// --- SUB-COMPONENT: DoughnutChart (for Analysis tab) ---
const DoughnutChart: React.FC<{ data: { label: string; value: number }[]; themeColor: string; title: string; }> = ({ data, themeColor, title }) => {
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const colors = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#f59e0b', '#14b8a6'];
    
    let cumulativePercent = 0;
    const gradientParts = data.map((item, index) => {
        const percent = total > 0 ? (item.value / total) * 100 : 0;
        const startPercent = cumulativePercent;
        cumulativePercent += percent;
        const endPercent = cumulativePercent;
        return `${colors[index % colors.length]} ${startPercent}% ${endPercent}%`;
    });
    const conicGradient = `conic-gradient(${gradientParts.join(', ')})`;

    return (
        <Card title={title} className="h-full">
            <div className="flex flex-col md:flex-row items-center justify-center gap-6 h-full">
                <div className="relative w-40 h-40">
                    <div className="absolute inset-0 rounded-full" style={{ background: conicGradient }}></div>
                    <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center">
                        <div className="text-center">
                            <p className="text-xs text-gray-500">Total</p>
                            <p className="font-bold text-xl" style={{color: themeColor}}>{formatCurrency(total)}</p>
                        </div>
                    </div>
                </div>
                <div className="flex-1 space-y-2 text-sm">
                    {data.map((item, index) => (
                        <div key={item.label} className="flex items-center justify-between">
                            <div className="flex items-center">
                                <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: colors[index % colors.length] }}></span>
                                <span className="text-gray-700">{item.label}</span>
                            </div>
                            <span className="font-semibold text-gray-800">{formatCurrency(item.value)}</span>
                        </div>
                    ))}
                </div>
            </div>
        </Card>
    );
};

// --- SUB-COMPONENT: AnnouncementBanner ---
const AnnouncementBanner: React.FC<{ announcement: Announcement }> = ({ announcement }) => {
    const [isVisible, setIsVisible] = useState(false);
    const DISMISSED_KEY = `announcement_dismissed_${announcement.id}`;

    useEffect(() => {
        const isDismissed = localStorage.getItem(DISMISSED_KEY);
        if (!isDismissed) {
            setIsVisible(true);
        }
    }, [announcement.id, DISMISSED_KEY]);

    const handleDismiss = () => {
        localStorage.setItem(DISMISSED_KEY, 'true');
        setIsVisible(false);
    };

    if (!isVisible) return null;

    return (
        <div className="bg-blue-100 border-l-4 border-blue-500 text-blue-800 p-4 rounded-r-lg shadow-md mb-6 animate-fade-in-down" role="alert">
            <div className="flex">
                <div className="py-1"><i className="fa-solid fa-bullhorn mr-4 text-2xl"></i></div>
                <div>
                    <p className="font-bold text-lg">{announcement.title}</p>
                    <p className="text-base mt-1">{announcement.content}</p>
                </div>
                <button onClick={handleDismiss} className="ml-auto -mx-1.5 -my-1.5 bg-blue-100 text-blue-500 rounded-lg focus:ring-2 focus:ring-blue-400 p-1.5 hover:bg-blue-200 inline-flex h-8 w-8" aria-label="Dismiss">
                    <span className="sr-only">Descartar</span>
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"></path></svg>
                </button>
            </div>
        </div>
    );
};

// --- SUB-COMPONENT: ChequeWarningBanner ---
const ChequeWarningBanner: React.FC<{ expiringCheques: any[], onNavigate: (page: string) => void }> = ({ expiringCheques, onNavigate }) => {
    if (expiringCheques.length === 0) return null;
    return (
        <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-800 p-4 rounded-r-lg shadow-md mb-6 animate-fade-in-down" role="alert">
            <div className="flex">
                <div className="py-1"><i className="fa-solid fa-file-invoice-dollar mr-4 text-2xl"></i></div>
                <div>
                    <p className="font-bold text-lg">Alerta de Vencimiento de Cheques</p>
                    <p className="text-base mt-1">Tiene {expiringCheques.length} cheque(s) con vencimiento en los próximos 3 días. Revise la sección de Compras para más detalles.</p>
                     <Button size="sm" variant="ghost" className="!text-yellow-800 !p-0 mt-2 hover:!bg-yellow-200" onClick={() => onNavigate('Compras')}>
                        Ir a Compras <i className="fa-solid fa-arrow-right ml-2"></i>
                    </Button>
                </div>
            </div>
        </div>
    );
}


// --- MAIN COMPONENT ---
interface DashboardProps {
  stats: {
    sales: number;
    prescriptions: number;
    pendingOrders: number;
    itemsLowStock: number;
    crystalsLowStock: number;
    contactLensesLowStock: number;
    itemsExpiring: number;
  };
  themeColor: string;
  onNavigate: (page: string) => void;
  sales: Sale[];
  appointments: Appointment[];
  cashSessions: CashSession[];
  announcements: Announcement[];
  purchaseInvoices: PurchaseInvoice[];
  suppliers: Supplier[];
  inventory?: InventoryProduct[];
  gridInventoryData?: InventoryData;
  contactLensGridData?: InventoryData;
  currentUser?: User;
  branchId?: string;
  users: User[];
  claims: Claim[];
}

const Dashboard: React.FC<DashboardProps> = ({ stats, themeColor, onNavigate, sales, appointments, cashSessions, announcements, purchaseInvoices, suppliers, inventory = [], gridInventoryData = {}, contactLensGridData = {}, currentUser, branchId, users, claims }) => {
    const [activeTab, setActiveTab] = useState('summary');
    const [startDate, setStartDate] = useState('2023-11-01');
    const [endDate, setEndDate] = useState('2023-11-30');

    // Low Stock Modal State
    const [isLowStockModalOpen, setIsLowStockModalOpen] = useState(false);
    const [lowStockModalType, setLowStockModalType] = useState<'general' | 'crystal' | 'contact'>('general');
    const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
    const [lowStockModalTitle, setLowStockModalTitle] = useState('');

    // Expiring Items Modal State
    const [isExpiringModalOpen, setIsExpiringModalOpen] = useState(false);
    const [expiringItems, setExpiringItems] = useState<ExpiringItem[]>([]);


    const latestAnnouncement = useMemo(() => {
        if (!announcements || announcements.length === 0) return null;
        return [...announcements].sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    }, [announcements]);
    
    const expiringCheques = useMemo(() => {
        const cheques: any[] = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Start of today
        const threeDaysFromNow = new Date();
        threeDaysFromNow.setDate(today.getDate() + 3);
        threeDaysFromNow.setHours(23, 59, 59, 999); // End of the 3rd day

        purchaseInvoices.forEach(invoice => {
            const supplier = suppliers.find(s => s.id === invoice.supplierId);
            invoice.payments.forEach(payment => {
                if (payment.method === 'Cheque' && payment.cheques) {
                    payment.cheques.forEach(cheque => {
                        const dueDate = parseDateString(cheque.dueDate);
                        if (dueDate && dueDate >= today && dueDate <= threeDaysFromNow) {
                            cheques.push({ ...cheque, invoiceNumber: invoice.invoiceNumber, supplierName: supplier?.name || 'N/A' });
                        }
                    });
                }
            });
        });
        return cheques;
    }, [purchaseInvoices, suppliers]);

    const { filteredSales, filteredExpenses } = useMemo(() => {
        const start = parseDateString(startDate);
        const end = parseDateString(endDate);
        if (!start || !end) return { filteredSales: [], filteredExpenses: [] };
        end.setUTCHours(23, 59, 59, 999);

        const fs = sales.filter(sale => {
            const saleDate = parseDateString(sale.date);
            return saleDate && saleDate >= start && saleDate <= end;
        });
        const fe = cashSessions.flatMap(s => s.transactions).filter(t => {
            const tDate = new Date(t.timestamp);
            return t.type === 'Gasto' && tDate >= start && tDate <= end;
        });
        return { filteredSales: fs, filteredExpenses: fe };
    }, [sales, cashSessions, startDate, endDate]);

    const kpiData = useMemo(() => {
        const revenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
        const cogs = filteredSales.reduce((sum, s) => sum + s.items.reduce((itemSum, item) => itemSum + (item.cost * item.quantity), 0), 0);
        const expenses = filteredExpenses.reduce((sum, t) => sum + Math.abs(t.amount), 0);
        const grossProfit = revenue - cogs;
        const netProfit = grossProfit - expenses;
        const netMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
        return { revenue, cogs, expenses, grossProfit, netProfit, netMargin };
    }, [filteredSales, filteredExpenses]);

    const revenueByCategory = useMemo(() => {
        const map: { [key: string]: number } = {};
        filteredSales.forEach(s => s.items.forEach(i => {
            const type = i.type || 'Otros';
            const itemPrice = i.calculatedPrice ?? (typeof i.price === 'number' ? i.price : 0);
            if (!map[type]) map[type] = 0;
            map[type] += itemPrice * i.quantity;
        }));
        return Object.entries(map).map(([l, v]) => ({ label: l, value: v })).sort((a, b) => b.value - a.value);
    }, [filteredSales]);

    const expensesByCategory = useMemo(() => {
        const map: { [key: string]: number } = {};
        filteredExpenses.forEach(e => {
            const cat = e.description.split(' ')[0] || 'Varios';
            const capCat = cat.charAt(0).toUpperCase() + cat.slice(1);
            if (!map[capCat]) map[capCat] = 0;
            map[capCat] += Math.abs(e.amount);
        });
        return Object.entries(map).map(([l, v]) => ({ label: l, value: v })).sort((a, b) => b.value - a.value);
    }, [filteredExpenses]);
    
    // --- Handlers for Low Stock Modals ---
    
    const handleShowGeneralLowStock = () => {
        const items: LowStockItem[] = inventory
            .filter(p => {
                if (branchId && p.branchId !== branchId) return false;
                return p.type !== 'Lentes' && 
                p.type !== 'Lentes de Contacto' && 
                p.criticalStock !== undefined && 
                p.criticalStock > 0 && 
                p.stock <= p.criticalStock
            })
            .map(p => ({
                id: p.id,
                name: p.name,
                characteristics: p.type,
                sku: p.sku,
                stock: p.stock,
                criticalStock: p.criticalStock!
            }));
        
        setLowStockItems(items);
        setLowStockModalType('general');
        setLowStockModalTitle('Items Agotados o con Bajo Stock');
        setIsLowStockModalOpen(true);
    };

    const handleShowGridLowStock = (type: 'crystal' | 'contact') => {
        const data = type === 'crystal' ? gridInventoryData : contactLensGridData;
        const items: LowStockItem[] = [];

        Object.entries(data).forEach(([key, gridData]) => {
            const typedGrid = gridData as GridData;
            const criticalStock = typedGrid._metadata?.criticalStock;
            
            if (criticalStock !== undefined && criticalStock > 0) {
                const parts = key.split('|');
                const addValue = parts[0]; 
                const characteristics = key.replace(/\|/g, ', ');
                
                Object.entries(typedGrid).forEach(([sph, cyls]) => {
                    if (sph === '_metadata') return;
                    Object.entries(cyls as any).forEach(([cyl, cellData]: [string, any]) => {
                         if (cellData && cellData.color && cellData.stock <= criticalStock) {
                             items.push({
                                 id: `${key}-${sph}-${cyl}`,
                                 name: type === 'crystal' ? 'Cristal de Stock' : 'Lente de Contacto',
                                 characteristics: characteristics,
                                 stock: cellData.stock,
                                 criticalStock: criticalStock,
                                 sph: sph,
                                 cyl: cyl,
                                 add: addValue
                             });
                         }
                    });
                });
            }
        });
        
        setLowStockItems(items);
        setLowStockModalType(type);
        setLowStockModalTitle(type === 'crystal' ? 'Cristales Agotados o con Bajo Stock' : 'Lentes de Contacto Agotados o con Bajo Stock');
        setIsLowStockModalOpen(true);
    };
    
    const handleShowExpiringItems = () => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const items: ExpiringItem[] = inventory
            .filter(p => {
                if (branchId && p.branchId !== branchId) return false;
                return !!p.expirationDate;
            })
            .map(p => {
                const expDate = new Date(p.expirationDate!);
                // Fix: timezone issue in calculation, ensure dates are comparable
                const diffTime = expDate.getTime() - today.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return {
                    id: p.id,
                    name: p.name,
                    sku: p.sku,
                    expirationDate: p.expirationDate!,
                    daysRemaining: diffDays,
                    stock: p.stock
                };
            })
            .filter(item => item.daysRemaining <= 90)
            .sort((a, b) => a.daysRemaining - b.daysRemaining);

        setExpiringItems(items);
        setIsExpiringModalOpen(true);
    };


    return (
        <div className="space-y-6">
            {latestAnnouncement && <AnnouncementBanner announcement={latestAnnouncement} />}
            <ChequeWarningBanner expiringCheques={expiringCheques} onNavigate={onNavigate} />

            <div className="bg-white rounded-lg shadow-sm p-2 max-w-md">
                <nav className="flex space-x-1">
                    <button
                        onClick={() => setActiveTab('summary')}
                        className={`w-1/2 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'summary' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                        style={activeTab === 'summary' ? { backgroundColor: themeColor } : {}}
                    >
                        Resumen General
                    </button>
                    <button
                        onClick={() => setActiveTab('analysis')}
                        className={`w-1/2 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeTab === 'analysis' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-100'}`}
                        style={activeTab === 'analysis' ? { backgroundColor: themeColor } : {}}
                    >
                        Análisis Financiero
                    </button>
                </nav>
            </div>

            {activeTab === 'summary' && (
                <div className="space-y-6 animate-fade-in">
                    {/* Unified Alert Section - Moved to Top */}
                    <div className="border-2 border-blue-300/50 bg-slate-50 rounded-xl p-6 relative overflow-hidden">
                         <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-400 to-indigo-500"></div>
                         <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                            <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
                                <i className="fa-solid fa-bell"></i>
                            </div>
                            Centro de Notificaciones de Stock
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                             <StatCard title="Items cercanos a la Caducidad" value={stats.itemsExpiring} icon={<i className="fa-solid fa-clock"></i>} themeColor="#ef4444" onClick={handleShowExpiringItems} />
                             <StatCard title="Items Agotados o con Bajo Stock" value={stats.itemsLowStock} icon={<i className="fa-solid fa-boxes-stacked"></i>} themeColor="#f97316" onClick={handleShowGeneralLowStock} />
                             <StatCard title="Cristales Agotados o con Bajo Stock" value={stats.crystalsLowStock} icon={<i className="fa-solid fa-glasses"></i>} themeColor="#3b82f6" onClick={() => handleShowGridLowStock('crystal')} />
                             <StatCard title="LC Agotados o con Bajo Stock" value={stats.contactLensesLowStock} icon={<i className="fa-solid fa-eye"></i>} themeColor="#0ea5e9" onClick={() => handleShowGridLowStock('contact')} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 gap-6">
                        <StatCard title="Ventas de Hoy" value={stats.sales} icon={<i className="fa-solid fa-dollar-sign"></i>} isCurrency change="+5.2%" changeType="increase" themeColor={themeColor} onClick={() => onNavigate('Ventas')} />
                        <StatCard title="Total Recetas" value={stats.prescriptions} icon={<i className="fa-solid fa-file-medical"></i>} themeColor={themeColor} onClick={() => onNavigate('Recetas')} />
                        <StatCard title="Pedidos en Taller" value={stats.pendingOrders} icon={<i className="fa-solid fa-clock"></i>} themeColor={themeColor} onClick={() => onNavigate('Taller')} />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 space-y-6">
                            <SalesPerformanceWidget sales={sales} themeColor={themeColor} />
                            {/* Optical Market - Now uses real users for login check */}
                            <OpticalMarket 
                                themeColor={themeColor} 
                                currentUserRole={currentUser?.role || 'Asistente'} 
                                users={users} 
                            />
                        </div>
                        <div className="flex flex-col gap-6">
                             <Card title="Resolutor de Reclamos" actions={<Button variant="ghost" size="sm" themeColor={themeColor} onClick={() => onNavigate('PostVenta')}>Ver Todos</Button>}>
                                <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2">
                                    {claims.length === 0 ? (
                                        <p className="text-gray-400 text-center text-sm py-4">No hay reclamos pendientes.</p>
                                    ) : (
                                        claims.slice(0, 5).map((claim) => (
                                            <div key={claim.id} className="p-3 bg-red-50 border border-red-100 rounded-lg shadow-sm">
                                                <div className="flex justify-between items-start mb-1">
                                                    <p className="font-bold text-gray-800 text-sm">{claim.customerName}</p>
                                                    <span className="text-[10px] font-bold bg-red-200 text-red-800 px-2 py-0.5 rounded-full">{claim.status}</span>
                                                </div>
                                                <p className="text-xs text-gray-500 font-mono mb-1">Orden: {claim.saleId} - {claim.date}</p>
                                                <p className="text-xs text-gray-700">
                                                    <strong>{claim.productName}</strong>
                                                </p>
                                                <p className="text-[10px] text-gray-500 italic mt-1 truncate" title={claim.reason}>
                                                    "{claim.reason}"
                                                </p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </Card>
                            <RecentActivity sales={sales} appointments={appointments} onNavigate={onNavigate} />
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'analysis' && (
                <div className="space-y-6 animate-fade-in">
                    <Card title="Filtrar Período de Análisis" className="!overflow-visible">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           <DatePickerInput label="Fecha de Inicio" selected={parseDateString(startDate)} onChange={date => setStartDate(formatDateToString(date))} />
                           <DatePickerInput label="Fecha de Fin" selected={parseDateString(endDate)} onChange={date => setEndDate(formatDateToString(date))} />
                        </div>
                    </Card>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        <KpiCard title="Ingresos Totales" value={formatCurrency(kpiData.revenue)} icon={<i className="fa-solid fa-sack-dollar"></i>} color="#10b981" tooltip="Suma total de todas las ventas en el período." />
                        <KpiCard title="Costo de Ventas" value={formatCurrency(kpiData.cogs)} icon={<i className="fa-solid fa-boxes-stacked"></i>} color="#f97316" tooltip="Costo total de los productos vendidos." />
                        <KpiCard title="Gastos Operativos" value={formatCurrency(kpiData.expenses)} icon={<i className="fa-solid fa-receipt"></i>} color="#ef4444" tooltip="Suma de todos los gastos registrados (arriendo, luz, etc.)." />
                        <KpiCard title="Margen Bruto" value={formatCurrency(kpiData.grossProfit)} icon={<i className="fa-solid fa-chart-pie"></i>} color="#3b82f6" tooltip="Ingresos - Costo de Ventas. Muestra la rentabilidad de los productos." />
                        <KpiCard title="Utilidad Neta" value={formatCurrency(kpiData.netProfit)} icon={<i className="fa-solid fa-piggy-bank"></i>} color="#8b5cf6" tooltip="Ganancia real después de todos los costos y gastos." />
                        <KpiCard title="Margen Neto" value={`${kpiData.netMargin.toFixed(1)}%`} icon={<i className="fa-solid fa-percent"></i>} color={themeColor} tooltip="Porcentaje de los ingresos que se convierte en ganancia neta." />
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="min-h-[400px]">
                           <DoughnutChart data={revenueByCategory} themeColor={themeColor} title="Ingresos por Categoría" />
                        </div>
                         <div className="min-h-[400px]">
                           <DoughnutChart data={expensesByCategory} themeColor="#ef4444" title="Desglose de Gastos Operativos" />
                        </div>
                    </div>
                </div>
            )}
            
            <LowStockModal
                isOpen={isLowStockModalOpen}
                onClose={() => setIsLowStockModalOpen(false)}
                title={lowStockModalTitle}
                items={lowStockItems}
                type={lowStockModalType}
                themeColor={themeColor}
            />
            
            <ExpiringItemsModal
                isOpen={isExpiringModalOpen}
                onClose={() => setIsExpiringModalOpen(false)}
                items={expiringItems}
                themeColor={themeColor}
            />
        </div>
    );
};

export default Dashboard;
