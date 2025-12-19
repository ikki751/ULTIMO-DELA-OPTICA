import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Sale, Customer, Payment, PaymentMethod, CashSession } from '../types';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import { formatCurrency, parseDateString, formatDateToString } from '../utils/formatter';
import DatePickerInput from '../components/ui/DatePickerInput';
import Modal from '../components/ui/Modal';
import QrScanner from '../components/ui/QrScanner';
import Button from '../components/ui/Button';
import InteractiveBarChart from '../components/charts/InteractiveBarChart';
import { printHtml } from '../utils/print';

const ITEMS_PER_PAGE = 10;

type SaleEvent = { type: 'sale'; timestamp: Date; data: Sale; };
type CashEvent = { type: 'cashEvent'; timestamp: Date; eventType: 'open' | 'close'; data: CashSession; };
type TimelineEvent = SaleEvent | CashEvent;


interface SalesProps {
  sales: Sale[];
  sessions: CashSession[];
  customers: Customer[];
  themeColor: string;
  onNavigate: (page: string, data?: any) => void;
  productTypes: string[];
}

const SalesAnalysisModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    sales: Sale[];
    productTypes: string[];
    themeColor: string;
}> = ({ isOpen, onClose, sales, productTypes, themeColor }) => {
    const [activeTab, setActiveTab] = useState<'products' | 'crystals' | 'contactLenses'>('products');
    const [rankingMode, setRankingMode] = useState<'best' | 'worst'>('best');
    const [selectedProductTypes, setSelectedProductTypes] = useState<string[]>([]);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const handleTypeToggle = (type: string) => {
        setSelectedProductTypes(prev => {
            if (prev.includes(type)) {
                return prev.filter(t => t !== type);
            } else {
                return [...prev, type];
            }
        });
    };

    const chartData = useMemo(() => {
        const counts: Record<string, number> = {};

        sales.forEach(sale => {
            sale.items.forEach(item => {
                if (activeTab === 'products') {
                    // Filter out lenses
                    if (item.type === 'Lentes' || item.type === 'Lentes de Contacto') return;
                    
                    // If types are selected, filter by them. If array is empty, show all (except lenses).
                    if (selectedProductTypes.length > 0 && !selectedProductTypes.includes(item.type)) return;

                    // Use product name as key
                    counts[item.name] = (counts[item.name] || 0) + item.quantity;

                } else if (activeTab === 'crystals') {
                    if (item.type !== 'Lentes') return;
                    
                    let key = item.name;
                    // Try to append details if available for better distinction
                    if (item.stockLensDetails) {
                        const d = item.stockLensDetails;
                        key = `${d.foco} ${d.material} ${d.tratamientos?.join(', ')} ${d.color}`;
                        if(item.additionalFields?.gridSph) {
                             key += ` (${item.additionalFields.gridSph}/${item.additionalFields.gridCyl})`;
                        }
                    }
                    counts[key] = (counts[key] || 0) + item.quantity;

                } else if (activeTab === 'contactLenses') {
                    if (item.type !== 'Lentes de Contacto') return;
                    
                    let key = item.name;
                    if (item.contactLensDetails) {
                        const d = item.contactLensDetails;
                        key = `${d.marca} ${d.nombreProducto || ''} ${d.foco} ${d.material}`;
                         if(item.additionalFields?.gridSph) {
                             key += ` (${item.additionalFields.gridSph}/${item.additionalFields.gridCyl})`;
                        }
                    }
                    counts[key] = (counts[key] || 0) + item.quantity;
                }
            });
        });

        // Convert to array
        const data = Object.entries(counts).map(([label, value]) => ({ label, value }));
        
        // Sorting Logic
        if (rankingMode === 'best') {
            // Descending: Highest sales first
            return data.sort((a, b) => b.value - a.value).slice(0, 50);
        } else {
            // Ascending: Lowest sales first (but > 0)
            return data.sort((a, b) => a.value - b.value).slice(0, 50);
        }

    }, [sales, activeTab, selectedProductTypes, rankingMode]);

    const handleExportCSV = () => {
        if (chartData.length === 0) {
            alert("No hay datos para exportar.");
            return;
        }

        const headers = ["Ranking", "Ítem", "Cantidad Vendida"];
        const csvRows = [headers.join(',')];

        chartData.forEach((item, index) => {
            const row = [
                index + 1,
                `"${item.label.replace(/"/g, '""')}"`,
                item.value
            ];
            csvRows.push(row.join(','));
        });

        const csvString = csvRows.join('\n');
        const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const dateStr = formatDateToString(new Date());
        const typeStr = activeTab === 'products' ? 'productos' : activeTab === 'crystals' ? 'cristales' : 'lentes_contacto';
        const modeStr = rankingMode === 'best' ? 'mas_vendidos' : 'menos_vendidos';
        
        link.setAttribute("href", url);
        link.setAttribute("download", `analisis_${modeStr}_${typeStr}_${dateStr}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handlePrint = () => {
        if (chartData.length === 0) {
            alert("No hay datos para imprimir.");
            return;
        }

        const titleSuffix = rankingMode === 'best' ? 'Más Vendidos (Top)' : 'Menos Vendidos (Oportunidad Promo)';
        const titleMap = {
            products: `Productos ${titleSuffix}`,
            crystals: `Cristales ${titleSuffix}`,
            contactLenses: `Lentes de Contacto ${titleSuffix}`
        };

        const rows = chartData.map((item, index) => `
            <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td>${item.label}</td>
                <td style="text-align: right;">${item.value}</td>
            </tr>
        `).join('');

        const html = `
            <html>
                <head>
                    <title>${titleMap[activeTab]}</title>
                    <style>
                        body { font-family: sans-serif; font-size: 12px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        th, td { border: 1px solid #ddd; padding: 8px; }
                        th { background-color: #f2f2f2; text-align: left; }
                        h1 { font-size: 18px; margin-bottom: 5px; }
                        .date { font-size: 10px; color: #666; margin-bottom: 15px; }
                    </style>
                </head>
                <body>
                    <h1>Reporte: ${titleMap[activeTab]}</h1>
                    <div class="date">Generado el: ${new Date().toLocaleString('es-CL')}</div>
                    <table>
                        <thead>
                            <tr>
                                <th style="text-align: center; width: 50px;">Ranking</th>
                                <th>Ítem</th>
                                <th style="text-align: right; width: 100px;">Cantidad</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </body>
            </html>
        `;
        printHtml(html);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Análisis de Ventas" footer={<Button onClick={onClose} themeColor={themeColor}>Cerrar</Button>}>
            <div className="space-y-4">
                
                {/* Category Tabs */}
                <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
                    <button
                        onClick={() => setActiveTab('products')}
                        className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'products' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Productos
                    </button>
                    <button
                        onClick={() => setActiveTab('crystals')}
                        className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'crystals' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Cristales
                    </button>
                    <button
                        onClick={() => setActiveTab('contactLenses')}
                        className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'contactLenses' ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Lentes de Contacto
                    </button>
                </div>

                {/* Filters */}
                {activeTab === 'products' && (
                    <div className="relative" ref={dropdownRef}>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Filtrar por Tipo de Producto:</label>
                        <button
                            type="button"
                            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                            className="relative w-full bg-white border border-gray-300 rounded-md shadow-sm pl-3 pr-10 py-2 text-left cursor-default focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                        >
                            <span className="block truncate">
                                {selectedProductTypes.length === 0 
                                    ? "Todos los tipos" 
                                    : selectedProductTypes.join(", ")}
                            </span>
                            <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none">
                                <i className={`fa-solid fa-chevron-down text-gray-400 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`}></i>
                            </span>
                        </button>

                        {isDropdownOpen && (
                            <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm">
                                <div 
                                    className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-gray-100 text-gray-900"
                                    onClick={() => { setSelectedProductTypes([]); setIsDropdownOpen(false); }}
                                >
                                    <span className={`block truncate ${selectedProductTypes.length === 0 ? 'font-bold' : 'font-normal'}`}>
                                        Todos
                                    </span>
                                    {selectedProductTypes.length === 0 && (
                                        <span className="absolute inset-y-0 right-0 flex items-center pr-4" style={{color: themeColor}}>
                                            <i className="fa-solid fa-check"></i>
                                        </span>
                                    )}
                                </div>
                                {productTypes.map((type) => {
                                    const isSelected = selectedProductTypes.includes(type);
                                    return (
                                        <div 
                                            key={type}
                                            className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-gray-100 text-gray-900"
                                            onClick={() => handleTypeToggle(type)}
                                        >
                                            <span className={`block truncate ${isSelected ? 'font-bold' : 'font-normal'}`}>
                                                {type}
                                            </span>
                                            {isSelected && (
                                                <span className="absolute inset-y-0 right-0 flex items-center pr-4" style={{color: themeColor}}>
                                                    <i className="fa-solid fa-check"></i>
                                                </span>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Ranking Mode Toggle */}
                <div className="grid grid-cols-2 gap-4 p-1 bg-gray-100 rounded-lg">
                    <button
                        onClick={() => setRankingMode('best')}
                        className={`flex items-center justify-center space-x-2 py-2 rounded-md text-sm font-bold transition-all duration-200 ${
                            rankingMode === 'best' 
                                ? 'bg-green-100 text-green-800 border border-green-200 shadow-sm' 
                                : 'text-gray-600 hover:bg-gray-200'
                        }`}
                    >
                        <i className="fa-solid fa-arrow-trend-up"></i>
                        <span>Más Vendidos (Top)</span>
                    </button>
                    <button
                        onClick={() => setRankingMode('worst')}
                        className={`flex items-center justify-center space-x-2 py-2 rounded-md text-sm font-bold transition-all duration-200 ${
                            rankingMode === 'worst' 
                                ? 'bg-orange-100 text-orange-800 border border-orange-200 shadow-sm' 
                                : 'text-gray-600 hover:bg-gray-200'
                        }`}
                    >
                        <i className="fa-solid fa-percent"></i>
                        <span>Menos Vendidos (Liquidación)</span>
                    </button>
                </div>

                <div className="h-64 w-full border rounded-lg p-4 bg-white">
                    {chartData.length > 0 ? (
                        <InteractiveBarChart 
                            data={chartData} 
                            themeColor={rankingMode === 'best' ? themeColor : '#f97316'} // Use Theme color for best, Orange for worst/promo
                        />
                    ) : (
                        <div className="flex items-center justify-center h-full text-gray-500">
                            No hay datos de ventas para la selección actual.
                        </div>
                    )}
                </div>

                <div className="flex justify-between items-center">
                    <div className="text-sm text-gray-500 italic">
                        {rankingMode === 'best' 
                            ? "Mostrando los productos con mayor rotación."
                            : "Mostrando productos con menor rotación (candidatos a promoción)."
                        }
                    </div>
                    <div className="flex gap-2">
                        <Button variant="secondary" size="sm" onClick={handlePrint} disabled={chartData.length === 0}>
                            <i className="fa-solid fa-print mr-2"></i>Imprimir Lista
                        </Button>
                        <Button variant="secondary" size="sm" onClick={handleExportCSV} disabled={chartData.length === 0}>
                            <i className="fa-solid fa-file-csv mr-2"></i>Exportar CSV
                        </Button>
                    </div>
                </div>

                <div className="border rounded-md overflow-hidden">
                    <div className={`px-4 py-2 border-b font-bold text-sm flex justify-between items-center ${rankingMode === 'best' ? 'bg-green-50 text-green-800' : 'bg-orange-50 text-orange-800'}`}>
                        <span>{rankingMode === 'best' ? 'Ranking: Productos Estrella' : 'Ranking: Oportunidad de Liquidación'}</span>
                        <span className="text-xs font-normal bg-white px-2 py-0.5 rounded border opacity-80">Top 50</span>
                    </div>
                    <div className="max-h-60 overflow-y-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 text-gray-600 sticky top-0">
                                <tr>
                                    <th className="px-4 py-2 w-16 text-center">#</th>
                                    <th className="px-4 py-2">Ítem / Descripción</th>
                                    <th className="px-4 py-2 text-right w-24">Cantidad</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {chartData.length > 0 ? (
                                    chartData.map((item, index) => (
                                        <tr key={index} className="hover:bg-gray-50">
                                            <td className="px-4 py-2 text-center font-bold text-gray-500">{index + 1}</td>
                                            <td className="px-4 py-2 text-gray-800">{item.label}</td>
                                            <td className="px-4 py-2 text-right font-semibold">{item.value}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                                            Sin datos para mostrar.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </Modal>
    );
};

const Sales: React.FC<SalesProps> = ({ sales, sessions, customers, themeColor, onNavigate, productTypes }) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [saleIdSearch, setSaleIdSearch] = useState('');
  const [sellerFilter, setSellerFilter] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');

  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedCustomerSales, setSelectedCustomerSales] = useState<Sale[]>([]);
  const [selectedCustomerName, setSelectedCustomerName] = useState('');
  
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);

  const sellers = useMemo(() => {
    const sellerSet = new Set<string>();
    sales.forEach(sale => sellerSet.add(sale.userName));
    return Array.from(sellerSet).sort();
  }, [sales]);

  const paymentMethods: (PaymentMethod | 'Múltiple')[] = ['Efectivo', 'Tarjeta de Débito', 'Tarjeta de Crédito', 'Transferencia Bancaria', 'Múltiple'];

  const timelineEvents = useMemo(() => {
    const saleEvents: SaleEvent[] = sales.map(sale => ({
        type: 'sale',
        timestamp: new Date(`${sale.date}T${sale.time}`),
        data: sale
    }));

    const cashEvents: CashEvent[] = sessions.flatMap(session => {
        const events: CashEvent[] = [{
            type: 'cashEvent',
            timestamp: new Date(session.startTime),
            eventType: 'open',
            data: session
        }];
        if (session.endTime) {
            events.push({
                type: 'cashEvent',
                timestamp: new Date(session.endTime),
                eventType: 'close',
                data: session
            });
        }
        return events;
    });

    return [...saleEvents, ...cashEvents].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [sales, sessions]);


  const filteredEvents = useMemo(() => {
    const hasSaleSpecificFilters = customerSearch || saleIdSearch || sellerFilter || paymentMethodFilter;
    
    return timelineEvents.filter(event => {
      const eventDate = event.timestamp;
      const start = startDate ? parseDateString(startDate) : null;
      const end = endDate ? parseDateString(endDate) : null;

      if (start && eventDate && eventDate < start) return false;
      if (end && eventDate) {
          const endOfDay = new Date(end);
          endOfDay.setUTCHours(23, 59, 59, 999);
          if (eventDate > endOfDay) return false;
      }
      
      if (event.type === 'cashEvent') {
          // Hide cash events if any sale-specific filter is active
          return !hasSaleSpecificFilters;
      }

      // It's a sale event, apply all filters
      const sale = event.data;
      if (customerSearch && !sale.customerName.toLowerCase().includes(customerSearch.toLowerCase())) return false;
      if (saleIdSearch && !sale.id.toLowerCase().includes(saleIdSearch.toLowerCase())) return false;
      if (sellerFilter && sale.userName !== sellerFilter) return false;

      if (paymentMethodFilter) {
          if (paymentMethodFilter === 'Múltiple') {
              if (sale.payments.length <= 1) return false;
          } else {
              if (!sale.payments.some(p => p.method === paymentMethodFilter)) return false;
          }
      }
      
      return true;
    });
  }, [timelineEvents, startDate, endDate, customerSearch, saleIdSearch, sellerFilter, paymentMethodFilter]);

  const totalSalesValue = useMemo(() => {
    return filteredEvents
        .filter((e): e is SaleEvent => e.type === 'sale')
        .reduce((sum, event) => sum + event.data.total, 0);
  }, [filteredEvents]);

  const totalPages = Math.ceil(filteredEvents.length / ITEMS_PER_PAGE);
  const paginatedEvents = filteredEvents.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  
  const handleScanSuccess = (decodedText: string) => {
    setScanError(null);
    if (/^\d{8}-\d{6}$/.test(decodedText) || decodedText.startsWith('sale-')) {
        setSaleIdSearch(decodedText);
        setIsScannerOpen(false);
    } else {
        setScanError(`Código "${decodedText}" no es un ID de venta válido.`);
    }
  };

  const handleViewCustomerHistory = (customerId: string, customerName: string) => {
    const customerSales = sales.filter(sale => sale.customerId === customerId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    setSelectedCustomerSales(customerSales);
    setSelectedCustomerName(customerName);
    setIsHistoryModalOpen(true);
  };

  const handleCustomerClick = (sale: Sale) => {
    if (sale.balanceDue > 0) {
        onNavigate('Cobrar Saldos', { saleId: sale.id });
    } else {
        handleViewCustomerHistory(sale.customerId, sale.customerName);
    }
  };
  
  const handleExportCSV = () => {
    const salesToExport = filteredEvents.filter((e): e is SaleEvent => e.type === 'sale').map(e => e.data);

    if (salesToExport.length === 0) {
        alert("No hay ventas para exportar con los filtros actuales.");
        return;
    }

    const headers = ["ID Venta", "Fecha", "Hora", "Cliente", "Vendedor", "Métodos de Pago", "Nº Pagos", "Total", "Pagado", "Saldo Pendiente"];

    const escapeCsvField = (field: any): string => {
        const str = String(field);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const csvRows = [headers.join(',')];

    salesToExport.forEach(sale => {
        const totalPaid = sale.total - sale.balanceDue;
        const paymentMethods = sale.payments.map(p => p.method).join('; ');
        const row = [
            escapeCsvField(sale.id),
            escapeCsvField(sale.date),
            escapeCsvField(sale.time),
            escapeCsvField(sale.customerName),
            escapeCsvField(sale.userName),
            escapeCsvField(paymentMethods),
            escapeCsvField(sale.payments.length),
            escapeCsvField(sale.total),
            escapeCsvField(totalPaid),
            escapeCsvField(sale.balanceDue)
        ];
        csvRows.push(row.join(','));
    });

    const csvString = csvRows.join('\n');
    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `reporte_ventas_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Reset page to 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [startDate, endDate, customerSearch, saleIdSearch, sellerFilter, paymentMethodFilter]);

  const getPaymentMethodDisplay = (payments: Payment[]) => {
    if (!payments || payments.length === 0) return 'N/A';
    return payments.map(p => p.method).join(', ');
  };

  const selectStyle = {
    backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
    backgroundPosition: 'right 0.75rem center',
    backgroundSize: '1.25em 1.25em',
    backgroundRepeat: 'no-repeat',
  } as React.CSSProperties;
  
  const selectClassName = "block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 pr-10 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500";


  return (
    <>
      <Card title="Historial de Ventas" actions={
          <div className="flex items-center gap-4">
              <Button onClick={() => setIsAnalysisModalOpen(true)} variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-200">
                  <i className="fa-solid fa-chart-bar mr-2"></i>
                  Análisis de Ventas
              </Button>
              <Button onClick={handleExportCSV} variant="secondary">
                  <i className="fa-solid fa-file-csv mr-2"></i>
                  Exportar a CSV
              </Button>
              <div className="text-right">
                  <p className="text-base text-gray-500">Total Ventas Filtradas</p>
                  <p className="text-2xl font-bold" style={{ color: themeColor }}>{formatCurrency(totalSalesValue)}</p>
              </div>
          </div>
      }>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6 p-4 border rounded-lg bg-gray-50">
          <DatePickerInput label="Fecha Desde" selected={parseDateString(startDate)} onChange={date => setStartDate(formatDateToString(date))} />
          <DatePickerInput label="Fecha Hasta" selected={parseDateString(endDate)} onChange={date => setEndDate(formatDateToString(date))} />
          <Input label="Buscar por Cliente" placeholder="Nombre del cliente..." value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} />
           <div className="relative">
            <Input 
                label="Buscar por ID Venta" 
                placeholder="ID de venta o escanear..." 
                value={saleIdSearch} 
                onChange={e => setSaleIdSearch(e.target.value)}
                containerClassName="pr-10"
            />
            <Button 
                variant="ghost" 
                className="!absolute right-0 bottom-0 !px-3 !py-2"
                onClick={() => { setScanError(null); setIsScannerOpen(true); }}
                aria-label="Escanear código de barras de la venta"
            >
                <i className="fa-solid fa-barcode text-2xl text-gray-500"></i>
            </Button>
          </div>
          <div>
            <label className="block text-base font-medium text-gray-600 mb-1">Filtrar por Vendedor</label>
            <select value={sellerFilter} onChange={e => setSellerFilter(e.target.value)} className={selectClassName} style={selectStyle}>
                <option value="">Todos los vendedores</option>
                {sellers.map(seller => <option key={seller} value={seller}>{seller}</option>)}
            </select>
          </div>
           <div>
            <label className="block text-base font-medium text-gray-600 mb-1">Filtrar por Método de Pago</label>
            <select value={paymentMethodFilter} onChange={e => setPaymentMethodFilter(e.target.value)} className={selectClassName} style={selectStyle}>
                <option value="">Todos los métodos</option>
                {paymentMethods.map(method => <option key={method} value={method}>{method}</option>)}
            </select>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-base text-left text-gray-600">
            <thead className="text-base text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">ID / Evento</th>
                <th scope="col" className="px-6 py-3">Fecha y Hora</th>
                <th scope="col" className="px-6 py-3">Cliente</th>
                <th scope="col" className="px-6 py-3">Método Pago</th>
                <th scope="col" className="px-6 py-3">Nº Items</th>
                <th scope="col" className="px-6 py-3 font-bold text-gray-800">Vendedor</th>
                <th scope="col" className="px-6 py-3 text-right">Total</th>
                <th scope="col" className="px-6 py-3 text-right">Pagado</th>
                <th scope="col" className="px-6 py-3 text-right">Saldo Pendiente</th>
              </tr>
            </thead>
            <tbody>
              {paginatedEvents.map(event => {
                if (event.type === 'sale') {
                    const sale = event.data;
                    return (
                        <tr key={sale.id} className="bg-white border-b hover:bg-gray-50">
                          <td className="px-6 py-4 font-mono text-base">{sale.id}</td>
                          <td className="px-6 py-4">{`${sale.date} ${sale.time}`}</td>
                          <td className="px-6 py-4 font-medium text-gray-900">
                            <button 
                              onClick={() => handleCustomerClick(sale)}
                              className="hover:underline focus:outline-none"
                              style={{ color: themeColor }}
                            >
                              {sale.customerName}
                            </button>
                          </td>
                          <td className="px-6 py-4">{getPaymentMethodDisplay(sale.payments)}</td>
                          <td className="px-6 py-4 text-center">{sale.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                          <td className="px-6 py-4 font-medium">{sale.userName}</td>
                          <td className="px-6 py-4 font-semibold text-right">{formatCurrency(sale.total)}</td>
                          <td className="px-6 py-4 font-semibold text-right text-green-600">
                            {formatCurrency(sale.total - sale.balanceDue)}
                          </td>
                          <td className={`px-6 py-4 font-semibold text-right ${sale.balanceDue > 0 ? 'text-red-600' : 'text-gray-500'}`}>
                              {formatCurrency(sale.balanceDue)}
                          </td>
                        </tr>
                    );
                } else { // cashEvent
                    const session = event.data;
                    if (event.eventType === 'open') {
                        return (
                            <tr key={`cash-${session.id}-open`} className="bg-blue-50 border-b">
                                <td colSpan={9} className="px-6 py-3 text-blue-800 font-semibold text-sm">
                                    <i className="fa-solid fa-play-circle mr-2"></i>
                                    Apertura de Caja por {session.startUser} - Monto Inicial: {formatCurrency(session.startingCash)}
                                </td>
                            </tr>
                        );
                    } else { // 'close'
                        const difference = session.difference;
                        const diffColor = Math.abs(difference) < 1 ? 'text-green-800' : 'text-red-800';
                        const diffBg = Math.abs(difference) < 1 ? 'bg-green-100' : 'bg-red-100';
                        const diffIcon = Math.abs(difference) < 1 ? 'fa-check-circle' : 'fa-exclamation-triangle';
                        return (
                            <tr key={`cash-${session.id}-close`} className="bg-gray-100 border-b">
                                <td colSpan={9} className="px-6 py-3 text-gray-800 font-semibold text-sm">
                                    <i className="fa-solid fa-stop-circle mr-2"></i>
                                    Cierre de Caja por {session.endUser}
                                    <span className={`ml-4 p-1 rounded ${diffBg} ${diffColor}`}>
                                        <i className={`fa-solid ${diffIcon} mr-1`}></i>
                                        Diferencia: {formatCurrency(difference)}
                                    </span>
                                </td>
                            </tr>
                        );
                    }
                }
              })}
              {filteredEvents.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-gray-500">No se encontraron eventos con los filtros aplicados.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4">
                <span className="text-sm text-gray-600">
                    Mostrando {paginatedEvents.length} de {filteredEvents.length} eventos
                </span>
                <div className="flex items-center gap-2">
                    <Button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} size="sm" variant="secondary">Anterior</Button>
                    <span className="text-sm font-semibold px-2">Página {currentPage} de {totalPages}</span>
                    <Button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} size="sm" variant="secondary">Siguiente</Button>
                </div>
            </div>
        )}

      </Card>
      <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Barras de la Venta">
        <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
      </Modal>

       <Modal
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          title={`Historial de Compras de ${selectedCustomerName}`}
      >
          {selectedCustomerSales.length > 0 ? (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2">
                  {selectedCustomerSales.map(sale => {
                        const initialPayment = sale.payments[0];
                        const balancePayments = sale.payments.slice(1);
                        const lastBalancePayment = balancePayments.length > 0 ? balancePayments[balancePayments.length - 1] : null;
                        const totalBalancePaid = balancePayments.reduce((sum, p) => sum + p.amount, 0);

                        return (
                            <div key={sale.id} className="p-4 bg-gray-50 rounded-lg border">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold text-gray-800">Orden #{sale.id}</p>
                                        <p className="text-sm text-gray-500">Fecha: {sale.date}</p>
                                    </div>
                                    <p className="font-bold text-lg" style={{ color: themeColor }}>
                                        {formatCurrency(sale.total)}
                                    </p>
                                </div>
                                <div className="mt-3 pt-3 border-t">
                                    <div className="text-sm space-y-2">
                                        {initialPayment && (
                                            <div className="flex justify-between">
                                                <span className="text-gray-600">
                                                    <i className="fa-solid fa-receipt mr-2 text-gray-400"></i>
                                                    Abono Inicial ({initialPayment.date}):
                                                </span>
                                                <span className="font-semibold text-green-600">{formatCurrency(initialPayment.amount)}</span>
                                            </div>
                                        )}
                                        {lastBalancePayment && sale.balanceDue === 0 && (
                                             <div className="flex justify-between">
                                                <span className="text-gray-600">
                                                    <i className="fa-solid fa-check-circle mr-2 text-green-500"></i>
                                                    Saldo Cancelado ({lastBalancePayment.date}):
                                                </span>
                                                <span className="font-semibold text-green-600">{formatCurrency(totalBalancePaid)}</span>
                                            </div>
                                        )}
                                         {sale.balanceDue > 0 && (
                                             <div className="flex justify-between">
                                                <span className="text-gray-600">
                                                    <i className="fa-solid fa-hourglass-half mr-2 text-yellow-500"></i>
                                                    Saldo Pendiente:
                                                </span>
                                                <span className="font-semibold text-red-600">{formatCurrency(sale.balanceDue)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                  })}
              </div>
          ) : (
              <p className="text-center text-gray-500 py-4">Este cliente no tiene compras registradas.</p>
          )}
      </Modal>
      
      <SalesAnalysisModal 
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        sales={sales}
        productTypes={productTypes}
        themeColor={themeColor}
      />
    </>
  );
};

export default Sales;