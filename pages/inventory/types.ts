// Fix: Added LensFilters interface to this file to colocate inventory-specific types.
export interface LensFilters {
    foco: string;
    material: string;
    color: string;
    fotocromatico: string;
    tratamiento: string;
    diametro: string;
    adicion: string;
    indiceRefraccion: string;
    supplier: string;
}

export interface ContactLensFilters {
    foco: string;
    material: string;
    marca: string;
    nombreProducto: string;
    dk: string;
    color: string;
    curvaBase: string;
    diametro: string;
    especial: string;
    adicion: string;
}

export interface CellData {
    stock: number;
    color: string;
    salePrice?: number;
    salePriceColor?: string;
    isPromoEligible?: boolean;
}
export type CylinderData = Record<string, CellData>;
// FIX: The index signature for GridData was too strict, causing issues with the _metadata property.
// The new type allows _metadata while still providing type safety for sphere/cylinder data access.
export type GridData = {
    [key: string]: CylinderData | { criticalStock?: number } | undefined;
    _metadata?: { criticalStock?: number };
};
export type InventoryData = Record<string, GridData>;
export interface ActiveCell {
    sph: string;
    cyl: string;
}
export interface ColorInfo {
    name: string;
    value: string;
    textColor: string;
    price: number;
}