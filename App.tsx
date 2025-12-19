
import React, { useState, useEffect, useMemo } from 'react';
import { 
  User, Customer, Appointment, Prescription, Sale, LabOrder, 
  InventoryProduct, CashSession, Notification, Announcement, 
  Quote, Supplier, PurchaseInvoice, Branch, Tenant, ShrinkageRecord, 
  LensOrder, Promotion, Claim, InvoicePayment, Payment,
  // FIX: Added Ophthalmologist to the types import
  Ophthalmologist
} from './types';
import { 
  MOCK_USERS, MOCK_CUSTOMERS, MOCK_APPOINTMENTS, MOCK_PRESCRIPTIONS, 
  MOCK_SALES, MOCK_LAB_ORDERS, MOCK_INVENTORY, MOCK_CASH_SESSIONS, 
  MOCK_NOTIFICATIONS, MOCK_ANNOUNCEMENTS, MOCK_QUOTES, MOCK_SUPPLIERS, 
  MOCK_PURCHASE_INVOICES, MOCK_BRANCHES, MOCK_TENANTS, MOCK_SHRINKAGE_RECORDS, 
  MOCK_CRYSTAL_ORDERS, MOCK_PROMOTIONS, MOCK_GRID_INVENTORY, MOCK_GRID_COLORS, 
  MOCK_GRID_FILTERS, MOCK_CONTACT_LENS_GRID_INVENTORY, MOCK_CONTACT_LENS_GRID_FILTERS,
  // FIX: Added missing MOCK_LAST_FILTERS import
  MOCK_LAST_FILTERS
} from './mockData';
import { INITIAL_NAV_ITEMS, MASTER_NAV_ITEMS } from './constants';

// FIX: Added missing constant imports from inventory constants
import { INITIAL_FILTER_OPTIONS, INITIAL_CONTACT_LENS_FILTER_OPTIONS } from './pages/inventory/constants';

// Pages
import Dashboard from './pages/Dashboard';
import Arqueo from './pages/Arqueo';
import Agenda from './pages/Agenda';
import SpecialistAttention from './pages/SpecialistAttention';
import OpticalPOS from './pages/OpticalPOS';
import Quotes from './pages/Quotes';
import CollectBalance from './pages/CollectBalance';
import Taller from './pages/Taller';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import Ophthalmologists from './pages/Ophthalmologists';
import Purchases from './pages/Purchases';
import Sales from './pages/Sales';
import Shrinkage from './pages/Shrinkage';
import PostSales from './pages/PostSales';
import Branches from './pages/Branches';
import Settings from './pages/Settings';
import MasterDashboard from './pages/MasterDashboard';
import Tenants from './pages/Tenants';
import Reports from './pages/Reports';
import SoporteInquilinos from './pages/SoporteInquilinos';
import LoginPage from './pages/LoginPage';
// FIX: Added missing Inventory page import
import Inventory from './pages/Inventory';

// Components
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';

const App: React.FC = () => {
  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  // Navigation State
  const [activePage, setActivePage] = useState('Panel de Control');
  const [activePageData, setActivePageData] = useState<any>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navItems, setNavItems] = useState(INITIAL_NAV_ITEMS);

  // Global UI State
  const [themeColor, setThemeColor] = useState('#00A79D');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Business Data States
  const [customers, setCustomers] = useState<Customer[]>(MOCK_CUSTOMERS);
  const [appointments, setAppointments] = useState<Appointment[]>(MOCK_APPOINTMENTS);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(MOCK_PRESCRIPTIONS);
  const [sales, setSales] = useState<Sale[]>(MOCK_SALES);
  const [labOrders, setLabOrders] = useState<LabOrder[]>(MOCK_LAB_ORDERS);
  const [inventory, setInventory] = useState<InventoryProduct[]>(MOCK_INVENTORY);
  const [cashSessions, setCashSessions] = useState<CashSession[]>(MOCK_CASH_SESSIONS);
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(MOCK_ANNOUNCEMENTS);
  const [quotes, setQuotes] = useState<Quote[]>(MOCK_QUOTES);
  const [suppliers, setSuppliers] = useState<Supplier[]>(MOCK_SUPPLIERS);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>(MOCK_PURCHASE_INVOICES);
  const [productTypes, setProductTypes] = useState(['Armazones', 'Cristales', 'Lentes de Contacto', 'Accesorios', 'Soluciones', 'Servicios', 'Otros']);
  const [ophthalmologists, setOphthalmologists] = useState<Ophthalmologist[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>(MOCK_PROMOTIONS);
  const [shrinkageRecords, setShrinkageRecords] = useState<ShrinkageRecord[]>(MOCK_SHRINKAGE_RECORDS);
  const [claims, setClaims] = useState<Claim[]>([]);
  
  // Multi-tenant selection
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  // Inventory Grids
  const [gridInventoryData, setGridInventoryData] = useState(MOCK_GRID_INVENTORY);
  const [gridColors, setGridColors] = useState(MOCK_GRID_COLORS);
  const [gridFilterOptions, setGridFilterOptions] = useState(INITIAL_FILTER_OPTIONS);
  const [gridLastFilters, setGridLastFilters] = useState(MOCK_LAST_FILTERS);

  const [contactLensGridData, setContactLensGridData] = useState(MOCK_CONTACT_LENS_GRID_INVENTORY);
  const [contactLensFilterOptions, setContactLensFilterOptions] = useState(INITIAL_CONTACT_LENS_FILTER_OPTIONS);
  const [contactLensLastFilters, setContactLensLastFilters] = useState(MOCK_CONTACT_LENS_GRID_FILTERS);

  // Timer effect
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Handlers
  const handleLogin = (username: string, password: string): boolean => {
    const user = MOCK_USERS.find(u => u.username === username && u.password === password);
    if (user && user.status === 'Activo') {
      setCurrentUser(user);
      if (user.role === 'Master') {
        setNavItems(MASTER_NAV_ITEMS);
        setActivePage('Panel Maestro');
      } else {
        setSelectedBranchId(user.accessibleBranchIds[0] || null);
      }
      return true;
    }
    return false;
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActivePage('Panel de Control');
  };

  const handleNavigate = (page: string, data?: any) => {
    setActivePage(page);
    setActivePageData(data);
    setIsSidebarOpen(false);
  };

  const currentBranch = useMemo(() => 
    MOCK_BRANCHES.find(b => b.id === selectedBranchId), 
  [selectedBranchId]);

  const isCashSessionOpen = useMemo(() => 
    cashSessions.some(s => s.status === 'Activa' && s.branchId === selectedBranchId),
  [cashSessions, selectedBranchId]);

  const handleAddPrescription = (rx: Prescription) => {
    setPrescriptions(prev => [...prev, rx]);
    setCustomers(prev => prev.map(c => 
      c.rut === rx.patientRUT ? { ...c, prescriptions: [...c.prescriptions, rx], lastVisit: rx.date } : c
    ));
  };

  const renderPage = () => {
    switch (activePage) {
      case 'Panel de Control':
        return <Dashboard 
          stats={{
            sales: sales.filter(s => s.date === currentTime.toISOString().split('T')[0]).length,
            prescriptions: prescriptions.length,
            pendingOrders: labOrders.filter(o => o.status !== 'Terminado' && o.status !== 'Despachado').length,
            itemsLowStock: inventory.filter(i => i.stock <= (i.criticalStock || 0)).length,
            crystalsLowStock: 0,
            contactLensesLowStock: 0,
            itemsExpiring: 0
          }}
          themeColor={themeColor}
          onNavigate={handleNavigate}
          sales={sales}
          appointments={appointments}
          cashSessions={cashSessions}
          announcements={announcements}
          purchaseInvoices={purchaseInvoices}
          suppliers={suppliers}
          users={MOCK_USERS}
          claims={claims}
        />;
      
      case 'Arqueo de Caja':
        return <Arqueo 
          sessions={cashSessions} 
          setSessions={setCashSessions} 
          currentUser={currentUser!} 
          themeColor={themeColor} 
          branchId={selectedBranchId!} 
          tenantId={currentUser!.tenantId!} 
          sales={sales} 
        />;

      case 'Agenda Especialistas':
        return <Agenda 
          appointments={appointments}
          onAddAppointment={(appt) => setAppointments(prev => [...prev, { ...appt, id: `appt-${Date.now()}`, branchId: selectedBranchId!, tenantId: currentUser!.tenantId! }])}
          onUpdateAppointment={(appt) => setAppointments(prev => prev.map(a => a.id === appt.id ? appt : a))}
          onDeleteAppointment={(id) => setAppointments(prev => prev.filter(a => a.id !== id))}
          customers={customers}
          setCustomers={setCustomers}
          branch={currentBranch}
          ophthalmologists={ophthalmologists}
          setOphthalmologists={setOphthalmologists}
          themeColor={themeColor}
        />;

      case 'Atención Especialista':
        return <SpecialistAttention 
          appointments={appointments} 
          onAddAppointment={(appt) => setAppointments(prev => [...prev, { ...appt, id: `appt-${Date.now()}`, branchId: selectedBranchId!, tenantId: currentUser!.tenantId! }])} 
          onUpdateAppointment={(appt) => setAppointments(prev => prev.map(a => a.id === appt.id ? appt : a))} 
          onDeleteAppointment={(id) => setAppointments(prev => prev.filter(a => a.id !== id))} 
          customers={customers} 
          setCustomers={setCustomers} 
          branch={currentBranch} 
          ophthalmologists={ophthalmologists} 
          setOphthalmologists={setOphthalmologists} 
          themeColor={themeColor} 
          currentUser={currentUser!} 
          onNavigate={handleNavigate} 
          onAddPrescription={handleAddPrescription} 
          onDeletePrescription={(id) => setPrescriptions(prev => prev.filter(p => p.id !== id))} 
          logoUrl={logoUrl} 
          prescriptions={prescriptions} 
        />;

      case 'Punto de Venta':
        return <OpticalPOS 
          prescriptionToEdit={activePageData}
          onSaleComplete={(details) => setSales(prev => [...prev, { ...details, id: `sale-${Date.now()}`, date: currentTime.toISOString().split('T')[0], time: currentTime.toTimeString().slice(0,5), tenantId: currentUser!.tenantId!, branchId: selectedBranchId!, userName: currentUser!.name } as any])}
          onQuoteComplete={(quote) => setQuotes(prev => [...prev, quote])}
          customers={customers}
          setCustomers={setCustomers}
          themeColor={themeColor}
          inventory={inventory}
          prescriptions={prescriptions}
          ophthalmologists={ophthalmologists}
          setOphthalmologists={setOphthalmologists}
          branchId={selectedBranchId!}
          onNavigate={handleNavigate}
          logoUrl={logoUrl}
          suppliers={suppliers}
          branches={MOCK_BRANCHES}
          setIsPosDirty={() => {}}
          gridInventoryData={gridInventoryData}
          contactLensGridData={contactLensGridData}
          gridColors={gridColors}
          currentUser={currentUser!}
          gridFilterOptions={gridFilterOptions}
          setGridFilterOptions={setGridFilterOptions}
          promotions={promotions}
          users={MOCK_USERS}
        />;

      case 'Cotizaciones':
        return <Quotes 
          quotes={quotes} 
          prescriptions={prescriptions} 
          onNavigate={handleNavigate} 
          onDelete={(id) => setQuotes(prev => prev.filter(q => q.id !== id))} 
          themeColor={themeColor} 
          logoUrl={logoUrl} 
          currentBranch={currentBranch} 
        />;

      case 'Cobrar Saldos':
        return <CollectBalance 
          sales={sales} 
          customers={customers} 
          onBalancePayment={(id, p) => setSales(prev => prev.map(s => s.id === id ? { ...s, balanceDue: s.balanceDue - p.amount, payments: [...s.payments, { ...p, date: currentTime.toISOString().split('T')[0], time: currentTime.toTimeString().slice(0,5), user: currentUser!.name }] } : s))} 
          themeColor={themeColor} 
          initialSearchData={activePageData} 
        />;

      case 'Taller':
        return <Taller 
          labOrders={labOrders} 
          onStatusChange={(id, status) => setLabOrders(prev => prev.map(o => o.id === id ? { ...o, status, statusHistory: [...o.statusHistory, { status, date: currentTime.toISOString() }] } : o))} 
          branches={MOCK_BRANCHES} 
        />;

      case 'Clientes':
        return <Customers 
          customers={customers} 
          setCustomers={setCustomers} 
          onNavigate={handleNavigate} 
          themeColor={themeColor} 
          branchId={selectedBranchId!} 
          tenantId={currentUser!.tenantId!} 
        />;

      case 'Pacientes':
        // Reusing Customers page for Pacientes for now
        return <Customers 
          customers={customers} 
          setCustomers={setCustomers} 
          onNavigate={handleNavigate} 
          themeColor={themeColor} 
          branchId={selectedBranchId!} 
          tenantId={currentUser!.tenantId!} 
        />;

      case 'Detalle Cliente':
        return <CustomerDetail 
          customer={activePageData} 
          onNavigate={handleNavigate} 
          onUpdateCustomer={(c) => setCustomers(prev => prev.map(old => old.id === c.id ? c : old))} 
          onAddPrescription={handleAddPrescription} 
          onAddSale={(s) => setSales(prev => [...prev, s])} 
          themeColor={themeColor} 
          sales={sales} 
          ophthalmologists={ophthalmologists} 
        />;

      case 'Especialistas':
        return <Ophthalmologists 
          ophthalmologists={ophthalmologists} 
          setOphthalmologists={setOphthalmologists} 
          themeColor={themeColor} 
          branches={MOCK_BRANCHES} 
          users={MOCK_USERS} 
          setUsers={() => {}} 
          tenantId={currentUser?.tenantId} 
        />;

      case 'Inventario':
        // FIX: Ensured the component name is Inventory (imported correctly now)
        return <Inventory 
          inventory={inventory} 
          setInventory={setInventory} 
          suppliers={suppliers} 
          setSuppliers={setSuppliers} 
          themeColor={themeColor} 
          branchId={selectedBranchId!} 
          onImport={(items) => setInventory(prev => [...prev, ...items as any])} 
          gridInventoryData={gridInventoryData} 
          setGridInventoryData={setGridInventoryData} 
          gridColors={gridColors} 
          setGridColors={setGridColors} 
          gridFilterOptions={gridFilterOptions} 
          setGridFilterOptions={setGridFilterOptions} 
          gridLastFilters={gridLastFilters} 
          setGridLastFilters={setGridLastFilters} 
          contactLensGridData={contactLensGridData} 
          setContactLensGridData={setContactLensGridData} 
          contactLensFilterOptions={contactLensFilterOptions} 
          setContactLensFilterOptions={setContactLensFilterOptions} 
          contactLensLastFilters={contactLensLastFilters} 
          setContactLensLastFilters={setContactLensLastFilters} 
          promotions={promotions} 
          setPromotions={setPromotions} 
        />;

      case 'Ventas':
        return <Sales 
          sales={sales} 
          sessions={cashSessions} 
          customers={customers} 
          themeColor={themeColor} 
          onNavigate={handleNavigate} 
          productTypes={productTypes} 
        />;

      case 'Mermas':
        return <Shrinkage 
          shrinkageRecords={shrinkageRecords} 
          onAddShrinkage={(r) => setShrinkageRecords(prev => [...prev, { ...r, id: `sh-${Date.now()}`, date: currentTime.toISOString().split('T')[0], userName: currentUser!.name, branchId: selectedBranchId!, tenantId: currentUser!.tenantId! }])} 
          inventory={inventory} 
          suppliers={suppliers} 
          purchaseInvoices={purchaseInvoices} 
          themeColor={themeColor} 
        />;

      case 'PostVenta':
        return <PostSales 
          customers={customers} 
          onNavigate={handleNavigate} 
          sales={sales} 
          onAddClaim={(newClaims) => setClaims(prev => [...prev, ...newClaims])} 
        />;

      case 'Sucursales':
        return <Branches 
          branches={MOCK_BRANCHES} 
          setBranches={() => {}} 
          themeColor={themeColor} 
          tenantId={currentUser?.tenantId} 
        />;

      case 'Configuración':
        return <Settings 
          logoUrl={logoUrl} 
          themeColor={themeColor} 
          onLogoChange={setLogoUrl} 
          onThemeColorChange={setThemeColor} 
          users={MOCK_USERS} 
          setUsers={() => {}} 
          branches={MOCK_BRANCHES} 
          navItems={navItems as any} 
          setNavItems={setNavItems as any} 
          currentUser={currentUser!} 
          tenants={MOCK_TENANTS} 
        />;

      // Master Pages
      case 'Panel Maestro':
        return <MasterDashboard 
          labOrders={labOrders} 
          tenants={MOCK_TENANTS} 
          sales={sales} 
          users={MOCK_USERS} 
          branches={MOCK_BRANCHES} 
          themeColor={themeColor} 
        />;

      case 'Inquilinos':
        return <Tenants 
          tenants={MOCK_TENANTS} 
          setTenants={() => {}} 
          themeColor={themeColor} 
        />;

      case 'Soporte Inquilinos':
        return <SoporteInquilinos 
          tenants={MOCK_TENANTS} 
          branches={MOCK_BRANCHES} 
          announcements={announcements} 
          setAnnouncements={setAnnouncements} 
          themeColor={themeColor} 
        />;

      case 'Reports':
        return <Reports 
          tenants={MOCK_TENANTS} 
          sales={sales} 
          users={MOCK_USERS} 
          branches={MOCK_BRANCHES} 
        />;

      default:
        return <Dashboard 
          stats={{ sales: 0, prescriptions: 0, pendingOrders: 0, itemsLowStock: 0, crystalsLowStock: 0, contactLensesLowStock: 0, itemsExpiring: 0 }}
          themeColor={themeColor}
          onNavigate={handleNavigate}
          sales={[]}
          appointments={[]}
          cashSessions={[]}
          announcements={[]}
          purchaseInvoices={[]}
          suppliers={[]}
          users={[]}
          claims={[]}
        />;
    }
  };

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} logoUrl={logoUrl} themeColor={themeColor} />;
  }

  return (
    <div className="flex h-screen bg-gray-100 font-sans text-gray-900 overflow-hidden">
      <Sidebar 
        isOpen={isSidebarOpen} 
        setIsOpen={setIsSidebarOpen} 
        activePage={activePage} 
        setActivePage={handleNavigate} 
        logoUrl={logoUrl} 
        themeColor={themeColor} 
        currentUser={currentUser} 
        navItems={navItems as any}
        isCashSessionOpen={isCashSessionOpen}
      />
      
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header 
          title={activePage} 
          setIsSidebarOpen={setIsSidebarOpen} 
          currentUser={currentUser} 
          branches={MOCK_BRANCHES}
          selectedBranchId={selectedBranchId}
          setSelectedBranchId={setSelectedBranchId}
          notifications={notifications}
          onMarkAsRead={(id) => setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))}
          onMarkAllAsRead={() => setNotifications(prev => setNotifications(prev.map(n => ({ ...n, read: true }))))}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          themeColor={themeColor}
          currentTime={currentTime}
          announcements={announcements}
        />
        
        <main className="flex-1 overflow-y-auto p-4 md:p-8 scroll-smooth">
          {renderPage()}
        </main>
      </div>
    </div>
  );
};

export default App;
