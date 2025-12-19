
import React from 'react';

export interface Promotion {
  id: string;
  name: string;
  type: 'ArmazonCristal' | 'SoloArmazon' | 'SoloCristal' | 'ProductoGeneral';
  price: number;
}

export interface EyeData {
  sph: number;
  cyl: number;
  axis: number;
}

export interface StockLensDetails {
    material: string;
    foco: string;
    tratamientos: string[];
    color: string;
    diametro: string;
    fotocromatico: string;
    indiceRefraccion: string;
    adicion: string;
}

export interface ContactLensDetails {
    foco: 'Monofocal' | 'Bifocal' | 'Multifocal';
    material: 'Blando' | 'Blando Tórico' | 'Semi-Rígido';
    adicion?: number;
    diametro?: number;
    marca: 'HK' | 'Coopervision' | 'Bausch & Lomb' | 'Johnson & Johnson' | 'Otra';
    nombreProducto?: string;
    dk?: number; // 20-180
    color: 'Sin color' | 'Tinte azul' | 'Miel' | 'Verde' | 'Gris' | 'Azul';
    curvaBase?: number; // 6-9 with one decimal
    especial?: 'Ninguno' | 'Multicurvo' | 'Escleral' | 'Prótesis' | 'Terapéutico';
}


export interface PriceTier {
  limit: number;
  price: number;
}

export interface CombinedPriceTier extends PriceTier {
  cylLimit: number;
}


export interface PriceMatrix {
  sphPositive?: PriceTier[];
  sphNegative?: PriceTier[];
  cylPurePositive?: PriceTier[];
  cylPureNegative?: PriceTier[];
  sphWithPositiveCyl?: Record<string, CombinedPriceTier[]>;
  sphWithNegativeCyl?: Record<string, CombinedPriceTier[]>;
}

export type ProductSource = 'local' | 'supplier';

export interface Product {
    id: string;
    sku: string;
    name: string;
    type: 'Lentes' | 'Armazones' | 'Lentes de Contacto' | 'Accesorios' | 'Soluciones' | 'Servicios' | 'Otros' | string;
    price: number | PriceMatrix;
    cost: number;
    stock: number;
    supplier: string;
    source: ProductSource;
    imageUrl?: string;
    branchId: string;
    stockLensDetails?: StockLensDetails;
    contactLensDetails?: ContactLensDetails;
    productionRange?: {
        sph: { min: number, max: number };
        cyl?: { min: number, max: number };
        add?: { min: number, max: number };
    };
    additionalFields?: Record<string, any>;
    promotionId?: string;
    criticalStock?: number;
    expirationDate?: string; // YYYY-MM-DD
    purchaseDate?: string; // YYYY-MM-DD
}

export interface InventoryProduct extends Product {}

export interface CartItem extends InventoryProduct {
    quantity: number;
    calculatedPrice?: number;
    isBackorder?: boolean;
    promoApplied?: string;
    // FIX: Added 'isPromoEligible' to support promotion logic.
    isPromoEligible?: boolean;
}


export interface Prescription {
    id: string;
    patientName: string;
    patientRUT: string;
    patientBirthDate?: string;
    date: string;
    time?: string;
    ophthalmologistId: string;
    ophthalmologistName: string;
    rightEye: EyeData;
    leftEye: EyeData;
    add?: number;
    add_int?: number;
    pdLejos?: number;
    pdCerca?: number;
    alturaOD?: number;
    alturaOI?: number;
    prismaOD?: number;
    prismaBaseOD?: 'Nasal' | 'Temporal' | 'Superior' | 'Inferior';
    prismaOI?: number;
    prismaBaseOI?: 'Nasal' | 'Temporal' | 'Superior' | 'Inferior';
    observations?: string;
    convenio?: string;
    branchId: string;
    tenantId: string;
    prescriptionType?: 'eyeglasses' | 'contactLenses';
    stockLensDetails?: StockLensDetails; // For eyeglasses
    contactLensDetails?: ContactLensDetails; // For contact lenses
    selectedLenses?: CartItem[];
}

export interface AIAnalysis {
    patientFriendlyExplanation: string;
    lensRecommendations: string[];
    frameSuggestions: string[];
}

export type PaymentMethod = 'Efectivo' | 'Tarjeta de Débito' | 'Tarjeta de Crédito' | 'Transferencia Bancaria';

export interface Payment {
    method: PaymentMethod;
    amount: number;
    date: string;
    time: string;
    user: string;
}

export interface Sale {
    id: string;
    date: string;
    time: string;
    customerId: string;
    customerName: string;
    items: CartItem[];
    total: number;
    payments: Payment[];
    balanceDue: number;
    prescriptionId: string;
    branchId: string;
    tenantId: string;
    userName: string;
}

export interface Appointment {
    id: string;
    customerId: string;
    patientName: string;
    date: string;
    time: string;
    status: 'Programada' | 'Confirmada' | 'Completada' | 'Cancelada' | 'En Espera' | 'Atendido' | 'Suspendido' | 'No presente' | 'Sobrecupo';
    notes: string;
    prevision?: string;
    branchId: string;
    tenantId: string;
    ophthalmologistId?: string;
    ophthalmologistName?: string;
}

export interface Customer {
    id: string;
    customerType: 'individual' | 'corporate';
    rut: string;
    name: string;
    email: string;
    phone: string;
    landline?: string;
    address?: string;
    sex?: 'Masculino' | 'Femenino';
    birthDate: string;
    lastVisit: string;
    prescriptions: Prescription[];
    purchaseHistory: Sale[];
    clinicalNotes?: string;
    clinicalImages?: ClinicalImage[];
    branchId: string;
    tenantId: string;
    companyName?: string;
    companyRUT?: string;
    companyAddress?: string;
    companyPhone?: string;
    companyEmail?: string;
    companyGiro?: string;
}

export interface ClinicalImage {
    id: string;
    url: string;
    description: string;
    date: string;
}

export interface Schedule {
    days: number[]; // 1 = Lunes, 7 = Domingo
    startTime: string; // "HH:mm"
    endTime: string; // "HH:mm"
    appointmentDuration: number; // in minutes
}

export interface Ophthalmologist {
    id: string;
    name: string;
    rut: string;
    specialty?: string;
    phone?: string;
    insurance?: string;
    medicalCenter?: string;
    observations?: string;
    schedule?: Schedule;
    hasAgenda?: boolean;
}

export interface User {
  id: number;
  name: string;
  username: string;
  password?: string;
  role: 'Master' | 'Super Administrador' | 'Administrador' | 'Óptico' | 'Asistente de Ventas' | 'Especialista';
  status: 'Activo' | 'Inactivo';
  accessibleBranchIds: string[];
  tenantId?: string;
}

export interface Branch {
    id: string;
    name: string;
    address: string;
    phone: string;
    tenantId: string;
}

export interface Notification {
    id: string;
    type: 'stock' | 'order' | 'appointment' | 'general';
    message: string;
    timestamp: string;
    read: boolean;
    link: {
        page: string;
        data?: any;
    };
}

export interface Announcement {
    id: string;
    title: string;
    content: string;
    createdAt: string;
    branchIds?: string[]; // Empty or undefined means global
}

export interface RecentActivityItem {
    id: string;
    type: 'sale' | 'appointment';
    icon: React.ReactNode;
    iconBgClass: string;
    text: string;
    time: string;
    timestamp: string;
}

export type CashTransactionType = 'Inicial' | 'Gasto' | 'Retiro' | 'Ingreso Manual' | 'Venta';
export type CashTransactionPaymentMethod = 'Efectivo' | 'Electrónico';


export interface CashTransaction {
    id: string;
    timestamp: string;
    type: CashTransactionType;
    amount: number;
    user: string;
    description: string;
    paymentMethod: CashTransactionPaymentMethod;
    receiptImage?: string;
    supplierName?: string;
    supplierRUT?: string;
}

export interface CashSession {
    id: string;
    startTime: string;
    endTime: string | null;
    startUser: string;
    endUser: string | null;
    startingCash: number;
    systemEndingCash: number;
    actualEndingCash: number | null;
    difference: number;
    status: 'Activa' | 'Cerrada';
    transactions: CashTransaction[];
    branchId: string;
    tenantId: string;
}

export interface Supplier {
    id: string;
    name: string;
    rut: string;
    address: string;
    landline: string;
    mobile: string;
    contactPerson: string;
    email: string;
    website: string;
    observations: string;
    bankName: string;
    bankAccountType: 'Cuenta Corriente' | 'Cuenta Vista' | 'Cuenta de Ahorro';
    bankAccountNumber: string;
    type: 'Cristales' | 'Lente Contacto' | 'Audífonos' | 'Productos';
}

export interface PurchaseOrderItem {
    productId: string;
    productName: string;
    quantity: number;
    cost: number;
}

export interface PurchaseOrder {
    id: string;
    supplierId: string;
    supplierName: string;
    orderDate: string;
    expectedDate: string;
    status: 'Borrador' | 'Enviado' | 'Recibido';
    items: PurchaseOrderItem[];
    totalCost: number;
    branchId: string;
    tenantId: string;
}

export interface PurchaseInvoiceItem {
    id: string;
    sku: string;
    productName: string;
    type?: string; // NEW FIELD: Product Category/Type
    marca?: string;
    model: string;
    color: string;
    quantity: number;
    netPrice: number;
    vat: number;
    totalPrice: number;
    imageUrl?: string;
}

export interface ChequePaymentDetail {
    bank: string;
    number: string;
    amount: number;
    dueDate: string;
}

export interface InvoicePayment {
    id: string;
    date: string;
    amount: number;
    method: 'Pago en Efectivo' | 'Abono en Efectivo' | 'Saldo' | 'Cheque' | 'Tarjeta de Débito' | 'Por Pagar';
    notes?: string;
    cheques?: ChequePaymentDetail[];
    dueDate?: string;
}


export interface PurchaseInvoice {
    id: string;
    supplierId: string;
    invoiceNumber: string;
    invoiceDate: string;
    items: PurchaseInvoiceItem[];
    totalAmount: number;
    paymentStatus: 'No Pagada' | 'Pagada Parcialmente' | 'Pagada';
    payments: InvoicePayment[];
    branchId: string;
    tenantId: string;
}


export interface Quote {
    id: string;
    customerId: string;
    customerName: string;
    date: string;
    time: string;
    expiryDate: string;
    items: CartItem[];
    total: number;
    prescriptionId: string;
    status: 'Borrador' | 'Enviado' | 'Aceptado' | 'Expirado';
    branchId: string;
    userId: number;
    userName: string;
    tenantId: string;
}

export interface Tenant {
    id: string;
    name: string;
    status: 'Activo' | 'Inactivo';
    createdAt: string;
}

export type LabOrderStatus = 'Trabajo aceptado' | 'Ingresado a pedidos' | 'Ingresado a pedidos de Rodenstock' | 'Ingresado a Pedidos de Mercavisión' | 'En espera de cristales de Mercavisión' | 'En espera de Cristales de Rodenstock' | 'En Montaje' | 'En Revisión' | 'Terminado' | 'Despachado';

export interface LabOrderStatusHistory {
    status: LabOrderStatus;
    date: string;
}

export interface LabOrder {
    id: string;
    orderDate: string;
    status: LabOrderStatus;
    statusHistory: LabOrderStatusHistory[];
    branchId: string;
}

export interface ShrinkageRecord {
  id: string;
  date: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  reason: string;
  userName: string;
  branchId: string;
  tenantId: string;
  supplierName: string;
  invoiceNumber: string;
}

export interface ReportData {
    title: string;
    startDate: string;
    endDate: string;
}

export interface ReportPayload {
    reportData: ReportData;
    sales: Sale[];
    inventory: InventoryProduct[];
    prescriptions: Prescription[];
    customers: Customer[];
    users: User[];
    logoUrl: string | null;
    branch: Branch | undefined;
}

export interface LensOrder {
  id: string;
  orderDate: string;
  saleId: string;
  customerName: string;
  productName: string;
  productSku: string;
  productDetails: string;
  prescriptionSummary: string;
  status: 'Pendiente' | 'Pedido' | 'Recibido';
  branchId: string;
  tenantId: string;
  supplierName: string;
  type: 'Lentes' | 'Lentes de Contacto';
}

export interface Claim {
  id: string;
  saleId: string;
  customerName: string;
  productName: string;
  productDetails: string;
  reason: string;
  date: string;
  status: 'Pendiente' | 'En Revisión' | 'Aprobado' | 'Rechazado';
}
