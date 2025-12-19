import { User, Tenant, Branch, Sale, Appointment, Prescription, LabOrder, Ophthalmologist, Customer, InventoryProduct, PurchaseOrder, CashSession, Notification, Announcement, Quote, Supplier, PurchaseInvoice, ShrinkageRecord, LensOrder, Promotion } from './types';
// FIX: `GridData` is defined in `pages/inventory/types.ts`, not the root `types.ts`.
import type { GridData, CylinderData } from './pages/inventory/types';
import { INITIAL_COLORS, INITIAL_GRID_FILTERS, INITIAL_FILTER_OPTIONS, initialDemoData, INITIAL_CONTACT_LENS_FILTER_OPTIONS, INITIAL_CONTACT_LENS_GRID_FILTERS, SPHERE_VALUES } from './pages/inventory/constants';

export const MOCK_PROMOTIONS: Promotion[] = [
  { id: 'promo-1', name: 'Promo Verano', type: 'ArmazonCristal', price: 99990 },
  { id: 'promo-2', name: 'Promo Escolar', type: 'ArmazonCristal', price: 79990 },
];

export const MOCK_USERS: User[] = [
  { id: 1, name: 'Maestro Admin', username: 'master', password: '123', role: 'Master', status: 'Activo', accessibleBranchIds: [] },
  { id: 2, name: 'Ana Contreras', username: 'acontreras', password: '123', role: 'Super Administrador', status: 'Activo', accessibleBranchIds: ['branch-1', 'branch-2'], tenantId: 'tenant-1' },
  { id: 3, name: 'Carlos Diaz', username: 'cdiaz', password: '123', role: 'Asistente de Ventas', status: 'Activo', accessibleBranchIds: ['branch-1'], tenantId: 'tenant-1' },
  { id: 4, name: 'Elena Soto', username: 'esoto', password: '123', role: 'Óptico', status: 'Inactivo', accessibleBranchIds: ['branch-2'], tenantId: 'tenant-1' },
  { id: 5, name: 'Jorge Martin', username: 'jmartin', password: '123', role: 'Administrador', status: 'Activo', accessibleBranchIds: ['branch-3'], tenantId: 'tenant-2' },
  { id: 6, name: 'Juan Caceres', username: 'jcaceres', password: '1234', role: 'Super Administrador', status: 'Activo', accessibleBranchIds: ['branch-1', 'branch-2'], tenantId: 'tenant-1' },
];

export const MOCK_TENANTS: Tenant[] = [
    { id: 'tenant-1', name: 'Ópticas Visión Clara', status: 'Activo', createdAt: '2023-01-15' },
    { id: 'tenant-2', name: 'Centro Óptico del Sol', status: 'Activo', createdAt: '2023-03-20' },
];

export const MOCK_BRANCHES: Branch[] = [
  { id: 'branch-1', name: 'Sucursal Principal', address: 'Av. Principal 123, Santiago', phone: '+56212345678', tenantId: 'tenant-1' },
  { id: 'branch-2', name: 'Sucursal Providencia', address: 'Los Leones 456, Providencia', phone: '+56287654321', tenantId: 'tenant-1' },
  { id: 'branch-3', name: 'Local Viña del Mar', address: 'Av. Libertad 789, Viña del Mar', phone: '+56321234567', tenantId: 'tenant-2' },
];

export const MOCK_CUSTOMERS: Customer[] = [
    { id: 'cust-1', customerType: 'individual', rut: '11.111.111-1', name: 'Juan Perez', email: 'juan.perez@email.com', phone: '+56911111111', birthDate: '1980-05-15', lastVisit: '2023-11-10', prescriptions: [], purchaseHistory: [], branchId: 'branch-1', tenantId: 'tenant-1' },
    { id: 'cust-2', customerType: 'individual', rut: '22.222.222-2', name: 'Maria Gonzalez', email: 'maria.gon@email.com', phone: '+56922222222', birthDate: '1992-09-20', lastVisit: '2023-11-05', prescriptions: [], purchaseHistory: [], branchId: 'branch-1', tenantId: 'tenant-1'},
    {
      id: 'cust-3',
      customerType: 'corporate',
      companyName: 'Constructora XYZ Ltda.',
      companyRUT: '76.123.456-7',
      companyAddress: 'Av. Vitacura 2939, Las Condes',
      companyPhone: '+56 2 2123 4567',
      companyEmail: 'compras@xyz.cl',
      companyGiro: 'Construcción',
      name: 'Diego Rivera', // Contact name
      rut: '15.123.456-7', // Contact RUT
      email: 'diego.rivera@xyz.cl',
      phone: '+56 9 8765 4321',
      birthDate: '', // Not applicable
      lastVisit: '2023-12-01',
      prescriptions: [],
      purchaseHistory: [],
      branchId: 'branch-1',
      tenantId: 'tenant-1',
    },
];

export const MOCK_OPHTHALMOLOGISTS: Ophthalmologist[] = [
  { id: 'op-1', name: 'Dra. Isabel Allende', rut: '12.345.678-9', specialty: 'Oftalmologo', phone: '+56912345678', insurance: 'Fonasa, Consalud', medicalCenter: 'Clínica Central', observations: 'Especialista en retina.', schedule: { days: [1, 3, 5], startTime: '09:00', endTime: '17:00', appointmentDuration: 30 }, hasAgenda: true },
  { id: 'op-2', name: 'Dr. Roberto Bolaño', rut: '9.876.543-2', specialty: 'Oftalmologo', phone: '+56987654321', insurance: 'Isapre Cruz Blanca', medicalCenter: 'Integramédica', observations: '', schedule: { days: [2, 4], startTime: '10:00', endTime: '18:00', appointmentDuration: 20 }, hasAgenda: false },
];

export const MOCK_PRESCRIPTIONS: Prescription[] = [
  { id: 'rec-1', patientName: 'Juan Perez', patientRUT: '11.111.111-1', patientBirthDate: '1980-05-15', date: '2023-11-10', ophthalmologistId: 'op-1', ophthalmologistName: 'Dra. Isabel Allende', rightEye: { sph: -1.25, cyl: -0.75, axis: 180 }, leftEye: { sph: -1.50, cyl: -0.50, axis: 175 }, add: 1.75, pdLejos: 64, branchId: 'branch-1', tenantId: 'tenant-1' },
  { id: 'rec-2', patientName: 'Maria Gonzalez', patientRUT: '22.222.222-2', date: '2023-11-05', ophthalmologistId: 'op-2', ophthalmologistName: 'Dr. Roberto Bolaño', rightEye: { sph: 2.00, cyl: 0, axis: 0 }, leftEye: { sph: 2.25, cyl: 0, axis: 0 }, add: 0, pdLejos: 62, branchId: 'branch-1', tenantId: 'tenant-1'},
];

MOCK_CUSTOMERS[0].prescriptions.push(MOCK_PRESCRIPTIONS[0]);
MOCK_CUSTOMERS[1].prescriptions.push(MOCK_PRESCRIPTIONS[1]);


export const MOCK_SALES: Sale[] = [
  { id: 'sale-20231110-123456', date: '2023-11-10', time: '11:30', customerId: 'cust-1', customerName: 'Juan Perez', items: [
      { id: 'frame-1', sku: 'FR-001', name: 'Armazón Ray-Ban', type: 'Armazones', price: 120000, cost: 60000, stock: 10, supplier: 'Luxottica', source: 'local', quantity: 1, branchId: 'branch-1' },
      { id: 'lens-1', sku: 'LN-001', name: 'Lente 1.67 Blue-Cut', type: 'Lentes', price: 80000, cost: 35000, stock: 0, supplier: 'Rodenstock', source: 'supplier', quantity: 2, branchId: 'branch-1' },
  ], total: 280000, payments: [{method: 'Tarjeta de Crédito', amount: 280000, date: '2023-11-10', time: '11:30', user: 'Carlos Diaz'}], balanceDue: 0, prescriptionId: 'rec-1', branchId: 'branch-1', tenantId: 'tenant-1', userName: 'Carlos Diaz' },
  { id: 'sale-20231105-654321', date: '2023-11-05', time: '15:00', customerId: 'cust-2', customerName: 'Maria Gonzalez', items: [
      { id: 'frame-2', sku: 'FR-002', name: 'Armazón Oakley', type: 'Armazones', price: 95000, cost: 50000, stock: 15, supplier: 'Luxottica', source: 'local', quantity: 1, branchId: 'branch-1' },
  ], total: 95000, payments: [{method: 'Efectivo', amount: 50000, date: '2023-11-05', time: '15:00', user: 'Carlos Diaz'}], balanceDue: 45000, prescriptionId: 'rec-2', branchId: 'branch-1', tenantId: 'tenant-1', userName: 'Carlos Diaz' },
];

MOCK_CUSTOMERS[0].purchaseHistory.push(MOCK_SALES[0]);
MOCK_CUSTOMERS[1].purchaseHistory.push(MOCK_SALES[1]);


export const MOCK_APPOINTMENTS: Appointment[] = [
  { id: 'appt-1', customerId: 'cust-1', patientName: 'Juan Perez', date: '2023-11-20', time: '10:00', status: 'Programada', notes: 'Control anual', prevision: 'Fonasa', branchId: 'branch-1', tenantId: 'tenant-1' },
  { id: 'appt-2', customerId: 'cust-2', patientName: 'Maria Gonzalez', date: '2023-11-20', time: '11:30', status: 'Confirmada', notes: 'Retiro de lentes', prevision: 'Consalud', branchId: 'branch-1', tenantId: 'tenant-1'},
];

export const MOCK_LAB_ORDERS: LabOrder[] = [
  { id: 'lab-1', orderDate: '2023-11-10', status: 'En Montaje', statusHistory: [{status: 'Trabajo aceptado', date: '2023-11-10'}, {status: 'En Montaje', date: '2023-11-12'}], branchId: 'branch-1' },
  { id: 'lab-2', orderDate: '2023-11-08', status: 'Terminado', statusHistory: [{status: 'Trabajo aceptado', date: '2023-11-08'}, {status: 'En Montaje', date: '2023-11-09'}, {status: 'Terminado', date: '2023-11-11'}], branchId: 'branch-1' },
];

export const MOCK_INVENTORY: InventoryProduct[] = [
    { id: 'frame-1', sku: 'FR-001', name: 'Armazón Ray-Ban', type: 'Armazones', price: 120000, cost: 60000, stock: 10, supplier: 'Luxottica', source: 'local', branchId: 'branch-1', promotionId: 'promo-1', criticalStock: 5 },
    { id: 'frame-2', sku: 'FR-002', name: 'Armazón Oakley', type: 'Armazones', price: 95000, cost: 50000, stock: 15, supplier: 'Luxottica', source: 'local', branchId: 'branch-1' },
    { id: 'lens-1', sku: 'LN-001', name: 'Lente 1.67 Blue-Cut', type: 'Lentes', price: 80000, cost: 35000, stock: 0, supplier: 'Rodenstock', source: 'supplier', branchId: 'branch-1', productionRange: { sph: {min: -10, max: 6}, cyl: {min: 0, max: 4} } },
    { id: 'acc-1', sku: 'AC-001', name: 'Estuche Rígido', type: 'Accesorios', price: 5000, cost: 2000, stock: 50, supplier: 'Varios', source: 'local', branchId: 'branch-1', criticalStock: 10 },
];

export const MOCK_PURCHASE_ORDERS: PurchaseOrder[] = [
    { id: 'po-1', supplierId: 'sup-1', supplierName: 'Luxottica', orderDate: '2023-10-15', expectedDate: '2023-11-15', status: 'Enviado', items: [{productId: 'frame-1', productName: 'Armazón Ray-Ban', quantity: 20, cost: 55000}], totalCost: 1100000, branchId: 'branch-1', tenantId: 'tenant-1' }
];

export const MOCK_CASH_SESSIONS: CashSession[] = [];

export const MOCK_NOTIFICATIONS: Notification[] = [
    { id: 'notif-1', type: 'stock', message: 'El producto "Armazón Ray-Ban" tiene bajo stock (10 unidades).', timestamp: new Date().toISOString(), read: false, link: { page: 'Inventario' } },
    { id: 'notif-2', type: 'order', message: 'El pedido de taller lab-2 ha sido terminado.', timestamp: new Date().toISOString(), read: true, link: { page: 'Taller' } }
];

export const MOCK_ANNOUNCEMENTS: Announcement[] = [
    { id: 'ann-1', title: 'Cierre por Festivo', content: 'Estimados, les recordamos que la sucursal permanecerá cerrada el próximo lunes por feriado legal.', createdAt: new Date().toISOString() }
];

export const MOCK_QUOTES: Quote[] = [
    { id: 'qt-1', customerId: 'cust-1', customerName: 'Juan Perez', date: '2023-10-25', time: '12:00', expiryDate: '2023-11-24', items: [], total: 150000, prescriptionId: 'rec-1', status: 'Enviado', branchId: 'branch-1', userId: 3, userName: 'Carlos Diaz', tenantId: 'tenant-1' }
];

export const MOCK_SUPPLIERS: Supplier[] = [
    { id: 'sup-1', name: 'Luxottica', rut: '77.777.777-7', address: 'Av. Vitacura 2939', landline: '+56211112222', mobile: '+56933334444', contactPerson: 'Ana Reyes', email: 'contacto@luxottica.cl', website: 'luxottica.com', observations: '', bankName: 'Santander', bankAccountType: 'Cuenta Corriente', bankAccountNumber: '123-456-789', type: 'Productos' },
    { id: 'sup-2', name: 'Rodenstock Chile', rut: '88.888.888-8', address: 'Av. Kennedy 5735', landline: '+56255556666', mobile: '+56977778888', contactPerson: 'Pedro Pascal', email: 'pedidos@rodenstock.cl', website: 'rodenstock.cl', observations: '', bankName: 'BCI', bankAccountType: 'Cuenta Corriente', bankAccountNumber: '987-654-321', type: 'Cristales' },
    { id: 'sup-3', name: 'Mercavisión', rut: '78.912.345-K', address: 'Calle Ficticia 123, Santiago', landline: '+56298765432', mobile: '+56912341234', contactPerson: 'Carlos Soto', email: 'pedidos@mercavision.cl', website: 'mercavision.cl', observations: 'Proveedor principal de cristales de stock.', bankName: 'Banco de Chile', bankAccountType: 'Cuenta Corriente', bankAccountNumber: '111-222-333', type: 'Cristales' }
];

export const MOCK_PURCHASE_INVOICES: PurchaseInvoice[] = [
    {
        id: 'inv-lux-001',
        supplierId: 'sup-1', // Luxottica
        invoiceNumber: 'F-2023-9876',
        invoiceDate: '2023-10-10',
        items: [
            {
                id: 'item-inv-1',
                sku: 'FR-001', // Armazón Ray-Ban
                productName: 'Armazón Ray-Ban',
                model: 'RB3025',
                color: 'Gold',
                quantity: 20,
                netPrice: 55000,
                vat: 10450,
                totalPrice: 65450 * 20,
            }
        ],
        totalAmount: 1309000,
        paymentStatus: 'Pagada',
        payments: [],
        branchId: 'branch-1',
        tenantId: 'tenant-1',
    }
];

export const MOCK_SHRINKAGE_RECORDS: ShrinkageRecord[] = [
    {
        id: 'shrnk-1',
        date: '2023-11-15',
        productId: 'frame-1',
        productName: 'Armazón Ray-Ban',
        sku: 'FR-001',
        quantity: 1,
        reason: 'Producto dañado en exhibición',
        userName: 'Carlos Diaz',
        branchId: 'branch-1',
        tenantId: 'tenant-1',
        supplierName: 'Luxottica',
        invoiceNumber: 'F-2023-9876',
    }
];

export const MOCK_CRYSTAL_ORDERS: LensOrder[] = [
    { id: 'order-c-1', orderDate: '2023-11-18', saleId: 'sale-20231118-xxxxxx', customerName: 'Laura Fernandez', productName: 'Lente de Stock: Monofocal Organico', productSku: 'GRID-MO-ORG--1.00--0.50', productDetails: 'Monofocal | Organico | Antirreflejos', prescriptionSummary: 'OD: -1.00/-0.50/90 | OI: -1.25/-0.25/85 | ADD: 0', status: 'Pendiente', branchId: 'branch-1', tenantId: 'tenant-1', supplierName: 'Mercavisión', type: 'Lentes' }
];
export const MOCK_CONTACT_LENS_ORDERS: LensOrder[] = [
    { id: 'order-cl-1', orderDate: '2023-11-19', saleId: 'sale-20231119-yyyyyy', customerName: 'Pedro Ramirez', productName: 'Lente de Contacto: Biofinity', productSku: 'CL-GRID-BIOFINITY-....', productDetails: 'Biofinity | CooperVision', prescriptionSummary: 'OD: -2.50/0.00/0 | OI: -2.75/0.00/0 | ADD: 0', status: 'Pedido', branchId: 'branch-1', tenantId: 'tenant-1', supplierName: 'CooperVision', type: 'Lentes de Contacto' }
];


// Modify demo data for promotions
const promoGridKey = "Monofocal|Organico|Sin color|Sin Fotocromático|Antirreflejos|70|0|1.56|Mercavisión";
const gridToModify = initialDemoData[promoGridKey];
if (gridToModify) {
    const sphereData = gridToModify["-1.00"] as CylinderData | undefined;
    if (sphereData && sphereData["-0.75"]) {
        sphereData["-0.75"].isPromoEligible = true;
    }
}


export const MOCK_GRID_INVENTORY = initialDemoData;
export const MOCK_GRID_COLORS = INITIAL_COLORS;
export const MOCK_GRID_FILTERS = INITIAL_FILTER_OPTIONS;
export const MOCK_LAST_FILTERS = INITIAL_GRID_FILTERS;

export const MOCK_CONTACT_LENS_GRID_INVENTORY = {
  'Monofocal|Blando Hidrogel de Silicona|Coopervision|Biofinity|145|Sin color|8.60|14.0|Ninguno|0': (() => {
    const gridData: GridData = {};
    const spheres = SPHERE_VALUES.filter(s => parseFloat(s) >= -8.00 && parseFloat(s) <= -0.50);
    const cylinders = ['0.00']; // Common spherical CLs
    const standardColor = INITIAL_COLORS.find(c => c.name === 'Estándar')?.value || '#dbeafe';
    for (const sph of spheres) {
      gridData[sph] = {};
      for (const cyl of cylinders) {
        gridData[sph][cyl] = { stock: Math.floor(Math.random() * 15) + 5, color: standardColor };
      }
    }
    return gridData;
  })(),
  'Monofocal|Blando Hidrogel de Silicona|Coopervision|Biofinity Toric|128|Sin color|8.70|14.5|Ninguno|0': (() => {
    const gridData: GridData = {};
    const spheres = SPHERE_VALUES.filter(s => parseFloat(s) >= -6.00 && parseFloat(s) <= 0);
    const cylinders = ['-0.75', '-1.25', '-1.75', '-2.25'];
    const standardColor = INITIAL_COLORS.find(c => c.name === 'Estándar')?.value || '#dbeafe';
    for (const sph of spheres) {
      gridData[sph] = {};
      for (const cyl of cylinders) {
          if (Math.random() > 0.4) { // Not all combinations exist
            gridData[sph][cyl] = { stock: Math.floor(Math.random() * 5) + 1, color: standardColor };
          }
      }
    }
    return gridData;
  })(),
};
export const MOCK_CONTACT_LENS_GRID_COLORS = INITIAL_COLORS;
export const MOCK_CONTACT_LENS_GRID_FILTERS = INITIAL_CONTACT_LENS_FILTER_OPTIONS;
export const MOCK_CONTACT_LENS_LAST_FILTERS = INITIAL_CONTACT_LENS_GRID_FILTERS;
