import type { ColorInfo, InventoryData, GridData, LensFilters, ContactLensFilters } from './types';

export const SPHERE_VALUES = Array.from({ length: 81 }, (_, i) => (8.00 - i * 0.25).toFixed(2)); // +8.00 to -12.00
export const CYLINDER_VALUES = Array.from({ length: 25 }, (_, i) => (0.00 - i * 0.25).toFixed(2)); // 0.00 to -6.00

export const INITIAL_COLORS: ColorInfo[] = [
    { name: 'Económico', value: '#dcfce7', textColor: 'text-green-900', price: 15000 },
    { name: 'Estándar', value: '#dbeafe', textColor: 'text-blue-900', price: 25000 },
    { name: 'Premium', value: '#e9d5ff', textColor: 'text-purple-900', price: 45000 },
    { name: 'Borrador', value: '', textColor: 'text-gray-900', price: 0 }
];

export const INITIAL_FILTER_OPTIONS: Record<keyof LensFilters, string[]> = {
    foco: ['Monofocal', 'Bifocal', 'Multifocal'],
    material: [
        'Mineral',
        'Organico',
        'Policarbonato'
    ],
    color: ['Blanco', 'Cafe', 'Gris', 'Verde'],
    fotocromatico: ['Sin Fotocromático', 'Fotocafé', 'Fotocafé RX', 'Fotogris RX'],
    tratamiento: ['Sin Tratamiento', 'Antirreflejos', 'Antirreflejos HMC', 'Antirreflejos Filtro Azul', 'Antirreflejos Capa Dura', 'Capa Dura'],
    diametro: ['60', '65', '70', '75'],
    adicion: ['0', '1.00', '1.25', '1.50', '1.75', '2.00', '2.25', '2.50', '2.75', '3.00'],
    indiceRefraccion: ['1.523', '1.548', '1.56', '1.59', '1.60', '1.67', '1.7', '1.74'],
    supplier: [],
};

export const INITIAL_GRID_FILTERS: LensFilters = {
    foco: 'Monofocal',
    material: 'Organico',
    color: 'Sin color',
    fotocromatico: 'Sin Fotocromático',
    tratamiento: 'Antirreflejos',
    diametro: '70',
    adicion: '0',
    indiceRefraccion: '1.56',
    supplier: 'Mercavisión',
};

export const INITIAL_CONTACT_LENS_FILTER_OPTIONS: Record<keyof ContactLensFilters, string[]> = {
    foco: ['Monofocal', 'Bifocal', 'Multifocal'],
    material: ['Semi-Rígido', 'Blando Hidrogel', 'Blando Hidrogel de Silicona'],
    marca: ['HK', 'Coopervision', 'Bausch & Lomb', 'Johnson & Johnson', 'Otra'],
    nombreProducto: ['Biofinity'], // User can add product names
    dk: [], // Will be dynamically generated
    color: ['Sin color', 'Tinte azul', 'Miel', 'Verde', 'Gris', 'Azul'],
    curvaBase: [], // Will be dynamically generated
    diametro: [], // Will be dynamically generated
    especial: ['Ninguno', 'Multicurvo', 'Escleral', 'Prótesis', 'Terapéutico'],
    adicion: ['0', '0.75', '1.00', '1.25', '1.50', '1.75', '2.00', '2.25', '2.50', '2.75', '3.00'],
};

export const INITIAL_CONTACT_LENS_GRID_FILTERS: ContactLensFilters = {
    foco: 'Monofocal',
    material: 'Blando Hidrogel',
    marca: 'HK',
    nombreProducto: 'Biofinity',
    dk: '8',
    color: 'Sin color',
    curvaBase: '8.60',
    diametro: '14.0',
    especial: 'Ninguno',
    adicion: '0',
};


const createInitialDemoData = (): InventoryData => {
  const demoData: InventoryData = {};
  const economicoColor = INITIAL_COLORS.find(c => c.name === 'Económico')?.value || '';
  const estandarColor = INITIAL_COLORS.find(c => c.name === 'Estándar')?.value || '';
  const premiumColor = INITIAL_COLORS.find(c => c.name === 'Premium')?.value || '';

  // --- LENTE 1: Monofocal Orgánico AR (Existente) ---
  const demoGridKey1 = "Monofocal|Organico|Sin color|Sin Fotocromático|Antirreflejos|70|0|1.56|Mercavisión";
  const demoGrid1: GridData = {
    _metadata: { criticalStock: 5 }
  };
  const stockMatrix1 = {
    "0.00": { "0.00": 25, "-0.25": 22, "-0.50": 18, "-0.75": 15, "-1.00": 12 },
    "-0.25": { "0.00": 20, "-0.25": 19, "-0.50": 16, "-0.75": 14, "-1.00": 11 },
    "-0.50": { "0.00": 18, "-0.25": 17, "-0.50": 15, "-0.75": 8, "-1.00": 9 },
    "-0.75": { "0.00": 15, "-0.25": 14, "-0.50": 11, "-0.75": 7, "-1.00": 5 },
    "-1.00": { "0.00": 12, "-0.25": 11, "-0.50": 9, "-0.75": 4, "-1.00": 2 },
    "-1.25": { "0.00": 10, "-0.25": 9, "-0.50": 7, "-0.75": 3 },
    "-1.50": { "0.00": 8, "-0.25": 7, "-0.50": 5 },
    "-1.75": { "0.00": 6, "-0.25": 5 },
    "-2.00": { "0.00": 4 },
  };
  for (const sph in stockMatrix1) {
    demoGrid1[sph] = {};
    const cyls = stockMatrix1[sph as keyof typeof stockMatrix1];
    for (const cyl in cyls) {
      const stock = cyls[cyl as keyof typeof cyls];
      demoGrid1[sph][cyl] = {
        stock,
        color: estandarColor,
      };
    }
  }
  demoData[demoGridKey1] = demoGrid1;

  // --- LENTE 2: Bifocal Policarbonato (Existente) ---
  const demoGridKey2 = "Bifocal|Policarbonato|Sin color|Sin Fotocromático|Capa Dura|70|1.50|1.60|Rodenstock";
  demoData[demoGridKey2] = {
      "1.00": {
          "-0.50": { stock: 8, color: economicoColor },
          "-0.75": { stock: 5, color: economicoColor },
      },
      "1.25": {
          "-0.50": { stock: 6, color: economicoColor },
          "-0.75": { stock: 4, color: economicoColor },
      },
      _metadata: { criticalStock: 3 }
  };

  // --- NUEVO LENTE 3: Monofocal Fotocromático ---
  const demoGridKey3 = "Monofocal|Organico|Fotocromático Café|Genérico|Capa Dura|65|0|1.56|Mercavisión";
  demoData[demoGridKey3] = {
      "1.00": {
          "0.00": { stock: 15, color: estandarColor },
          "-0.25": { stock: 12, color: estandarColor },
          "-0.50": { stock: 9, color: estandarColor },
      },
      "1.25": {
          "0.00": { stock: 14, color: estandarColor },
          "-0.25": { stock: 10, color: estandarColor },
          "-0.50": { stock: 8, color: estandarColor },
      },
      "1.50": {
          "0.00": { stock: 11, color: estandarColor },
          "-0.25": { stock: 7, color: estandarColor },
      },
  };

  // --- NUEVO LENTE 4: Multifocal Avanzado ---
  const demoGridKey4 = "Multifocal|Policarbonato|Sin color|Sin Fotocromático|Antirreflejos, Filtro Azul|75|2.00|1.60|Rodenstock";
  demoData[demoGridKey4] = {
      "2.00": {
          "-1.00": { stock: 5, color: premiumColor },
          "-1.25": { stock: 4, color: premiumColor },
          "-1.50": { stock: 2, color: premiumColor },
      },
      "2.25": {
          "-1.00": { stock: 5, color: premiumColor },
          "-1.25": { stock: 3, color: premiumColor },
          "-1.50": { stock: 1, color: premiumColor },
      },
  };

  return demoData;
};

export const initialDemoData = createInitialDemoData();

export const getInitialInventoryData = (): InventoryData => {
    return initialDemoData;
};