
import React from 'react';

export const INITIAL_NAV_ITEMS = [
  // 1. Panel de Control
  { name: 'Panel de Control', icon: <i className="fa-solid fa-chart-pie"></i>, category: 'General' },

  // 2. Operaciones
  { name: 'Arqueo de Caja', icon: <i className="fa-solid fa-balance-scale"></i>, category: 'Operaciones' },
  { name: 'Agenda Especialistas', icon: <i className="fa-solid fa-calendar-days"></i>, category: 'Operaciones' },
  { name: 'Atención Especialista', icon: <i className="fa-solid fa-user-doctor"></i>, category: 'Operaciones' },
  { name: 'Punto de Venta', icon: <i className="fa-solid fa-cash-register"></i>, category: 'Operaciones' },
  { name: 'Cotizaciones', icon: <i className="fa-solid fa-file-invoice"></i>, category: 'Operaciones' },
  { name: 'Cobrar Saldos', icon: <i className="fa-solid fa-hand-holding-dollar"></i>, category: 'Operaciones' },
  { name: 'Taller', icon: <i className="fa-solid fa-screwdriver-wrench"></i>, category: 'Operaciones' },
  { 
    name: 'Pedidos', 
    icon: <i className="fa-solid fa-clipboard-check"></i>,
    category: 'Operaciones',
    subItems: [
      { name: 'Pedidos Cristales', icon: <i className="fa-solid fa-glasses"></i> },
      { name: 'Pedidos Lentes de Contacto', icon: <i className="fa-solid fa-circle-dot"></i> },
    ]
  },

  // 3. Personas
  { name: 'Clientes', icon: <i className="fa-solid fa-users"></i>, category: 'Gestión Personas' },
  { name: 'Pacientes', icon: <i className="fa-solid fa-hospital-user"></i>, category: 'Gestión Personas' },
  { name: 'Especialistas', icon: <i className="fa-solid fa-user-doctor"></i>, category: 'Gestión Personas' },

  // 4. Inventario y Finanzas
  { name: 'Compras', icon: <i className="fa-solid fa-dolly"></i>, category: 'Gestión Comercial' },
  { name: 'Ventas', icon: <i className="fa-solid fa-file-invoice-dollar"></i>, category: 'Gestión Comercial' },
  { name: 'Mermas', icon: <i className="fa-solid fa-arrow-down-wide-short"></i>, category: 'Gestión Comercial' },
  { name: 'Inventario', icon: <i className="fa-solid fa-boxes-stacked"></i>, category: 'Gestión Comercial' },

  // 5. Post Venta
  { name: 'PostVenta', icon: <i className="fa-solid fa-headset"></i>, category: 'Servicio' },

  // 6. Sucursales (Admin)
  { name: 'Sucursales', icon: <i className="fa-solid fa-store"></i>, category: 'Administración' },
  { name: 'Configuración', icon: <i className="fa-solid fa-gears"></i>, category: 'Administración' },
];


export const MASTER_NAV_ITEMS = [
  { name: 'Panel Maestro', icon: <i className="fa-solid fa-crown"></i>, category: 'Global' },
  { name: 'Inquilinos', icon: <i className="fa-solid fa-building-user"></i>, category: 'Global' },
  { name: 'Taller Global', icon: <i className="fa-solid fa-globe"></i>, category: 'Global' },
  { name: 'Estadísticas', icon: <i className="fa-solid fa-chart-line"></i>, category: 'Global' },
  { name: 'Soporte Inquilinos', icon: <i className="fa-solid fa-chalkboard-teacher"></i>, category: 'Global' },
  { name: 'Configuración', icon: <i className="fa-solid fa-gears"></i>, category: 'Global' },
];
