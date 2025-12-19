import React, { useMemo, useEffect } from 'react';
// Fix: Corrected import for LensFilters from its new location.
import type { LensFilters } from '../../pages/inventory/types';
import { INITIAL_FILTER_OPTIONS } from '../../pages/inventory/constants';
import FilterSelect from '../../pages/inventory/FilterSelect';
import { Supplier } from '../../types';

interface CrystalDefinitionProps {
    filters: LensFilters;
    onFiltersChange: (updates: Partial<LensFilters>) => void;
    filterOptions: Record<keyof LensFilters, string[]>;
    onAddFilterOption: (filterName: keyof LensFilters, newOption: string) => void;
    canAddOptions?: boolean;
    suppliers?: Supplier[];
}

const CrystalDefinition: React.FC<CrystalDefinitionProps> = ({
    filters,
    onFiltersChange,
    filterOptions,
    onAddFilterOption,
    canAddOptions = true,
    suppliers = [],
}) => {
    
    const handleFilterChange = (filterName: keyof LensFilters, value: string) => {
        onFiltersChange({ [filterName]: value });
    };

    const dynamicFilterOptions = useMemo(() => {
        const newOptions = JSON.parse(JSON.stringify(filterOptions));

        // GENERAL RULES
        if (filters.foco === 'Multifocal' || filters.foco === 'Bifocal') {
            newOptions.material = ['Organico'];
        }

        if (filters.material === 'Mineral') {
            newOptions.indiceRefraccion = ['1.523', '1.7'];
            newOptions.tratamiento = ['Antirreflejos', 'Sin Tratamiento'];
            newOptions.color = ['Blanco'];
            newOptions.diametro = ['65'];
            if (filters.foco === 'Monofocal' && filters.indiceRefraccion === '1.7') {
                newOptions.fotocromatico = ['Sin Fotocromático'];
            }
        }

        if (filters.material === 'Policarbonato') {
            newOptions.indiceRefraccion = ['1.59'];
            newOptions.diametro = ['65', '70'];
            newOptions.tratamiento = ['Antirreflejos Capa Dura'];
            newOptions.fotocromatico = ['Sin Fotocromático'];
            newOptions.color = ['Blanco'];
        }
        
        // SPECIFIC COMBINATION RULES
        const isBlueFilterCombo =
        filters.foco === 'Monofocal' &&
        filters.material === 'Organico' &&
        filters.tratamiento === 'Antirreflejos Filtro Azul';
        
        if (isBlueFilterCombo) {
        newOptions.diametro = ['65', '70'];
        newOptions.indiceRefraccion = ['1.56', '1.67'];
        newOptions.fotocromatico = ['Sin Fotocromático'];
        }
        
        if (isBlueFilterCombo && filters.indiceRefraccion === '1.67') {
            newOptions.diametro = ['60', '65', '70', '75'];
        }

        const isHighIndexMonofocal =
        filters.foco === 'Monofocal' &&
        filters.material === 'Organico' &&
        filters.indiceRefraccion === '1.67';
        
        if (isHighIndexMonofocal) {
        newOptions.tratamiento = ['Antirreflejos Capa Dura', 'Antirreflejos Filtro Azul'];
        newOptions.fotocromatico = ['Sin Fotocromático'];
        }

        const isHighIndexHardCoating =
        filters.indiceRefraccion === '1.67' &&
        filters.tratamiento === 'Antirreflejos Capa Dura';

        if (isHighIndexHardCoating) {
        newOptions.diametro = ['65', '75'];
        }

        const isPhotoRXCombo =
        filters.foco === 'Monofocal' &&
        filters.material === 'Organico' &&
        filters.tratamiento === 'Antirreflejos Capa Dura' &&
        (filters.fotocromatico === 'Fotocafé RX' || filters.fotocromatico === 'Fotogris RX');

        if (isPhotoRXCombo) {
        newOptions.indiceRefraccion = ['1.56'];
        newOptions.diametro = ['65', '70'];
        }

        const isFotocafePreCombo = 
            filters.foco === 'Monofocal' &&
            filters.material === 'Organico' &&
            filters.fotocromatico === 'Fotocafé';
        if (isFotocafePreCombo) {
            newOptions.tratamiento = ['Antirreflejos Capa Dura'];
        }
        
        const isFotocafeCombo = 
            filters.foco === 'Monofocal' &&
            filters.material === 'Organico' &&
            filters.tratamiento === 'Antirreflejos Capa Dura' &&
            filters.fotocromatico === 'Fotocafé';
        
        if (isFotocafeCombo) {
            newOptions.indiceRefraccion = ['1.548'];
            newOptions.diametro = ['65'];
        } else if (filters.foco === 'Monofocal' && filters.material === 'Organico') {
            newOptions.indiceRefraccion = (newOptions.indiceRefraccion || filterOptions.indiceRefraccion).filter((opt: string) => opt !== '1.548');
        }

        // FINAL OVERWRITES FOR BIFOCAL/MULTIFOCAL (must be last)
        if (filters.foco === 'Bifocal') {
            newOptions.material = ['Organico'];
            newOptions.indiceRefraccion = ['1.56'];
            newOptions.diametro = ['70'];
            newOptions.tratamiento = ['Antirreflejos Capa Dura'];
        }

        if (filters.foco === 'Multifocal') {
            newOptions.material = ['Organico'];
            newOptions.indiceRefraccion = ['1.56'];
            newOptions.diametro = ['75'];
            newOptions.tratamiento = ['Antirreflejos Filtro Azul'];
        }

        return newOptions;
    }, [filters, filterOptions]);
    
    useEffect(() => {
        const updates: Partial<LensFilters> = {};

        (Object.keys(filters) as Array<keyof LensFilters>).forEach(key => {
            const currentOptions = dynamicFilterOptions[key];
            if (currentOptions && currentOptions.length > 0 && !currentOptions.includes(filters[key])) {
                updates[key] = currentOptions[0];
            }
        });

        if (filters.color !== 'Blanco' && filters.fotocromatico !== 'Sin Fotocromático') {
            updates.fotocromatico = 'Sin Fotocromático';
        }
        if ((filters.foco === 'Multifocal' || filters.foco === 'Bifocal') && filters.fotocromatico !== 'Sin Fotocromático') {
            updates.fotocromatico = 'Sin Fotocromático';
        }
        const isColorEnabled = filters.foco === 'Monofocal' && filters.material === 'Organico' && filters.tratamiento === 'Sin Tratamiento';
        if (!isColorEnabled && filters.color !== 'Blanco') {
            updates.color = 'Blanco';
        }
        if (filters.foco === 'Monofocal' && filters.adicion !== '0') {
            updates.adicion = '0';
        }
        const isPhotoRX = filters.fotocromatico === 'Fotocafé RX' || filters.fotocromatico === 'Fotogris RX';
        if (isPhotoRX && filters.tratamiento !== 'Antirreflejos Capa Dura') {
            updates.tratamiento = 'Antirreflejos Capa Dura';
        }

        if (Object.keys(updates).length > 0) {
            onFiltersChange(updates);
        }
    }, [filters, dynamicFilterOptions, onFiltersChange]);

    const isBlueFilterCombo =
      filters.foco === 'Monofocal' &&
      filters.material === 'Organico' &&
      filters.tratamiento === 'Antirreflejos Filtro Azul';

    const isHighIndexMonofocal =
      filters.foco === 'Monofocal' &&
      filters.material === 'Organico' &&
      filters.indiceRefraccion === '1.67';
    
    const isPhotoRX = filters.fotocromatico === 'Fotocafé RX' || filters.fotocromatico === 'Fotogris RX';

    const isMineralHighIndexCombo = filters.foco === 'Monofocal' && filters.material === 'Mineral' && filters.indiceRefraccion === '1.7';
    
    const isFotocromaticoDisabled = isBlueFilterCombo || filters.color !== 'Blanco' || filters.foco === 'Multifocal' || filters.foco === 'Bifocal' || filters.material === 'Policarbonato' || isHighIndexMonofocal || isMineralHighIndexCombo;
    const isColorDisabled = !(filters.foco === 'Monofocal' && filters.material === 'Organico' && filters.tratamiento === 'Sin Tratamiento');
    const isTratamientoDisabled = filters.foco === 'Multifocal' || filters.foco === 'Bifocal' || isPhotoRX;

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-6">
            <div className="space-y-4">
                <h3 className="font-semibold text-gray-700 text-base border-b pb-2 flex items-center gap-2">
                    <i className="fa-solid fa-ruler-combined text-blue-600"></i>
                    Diseño del Lente
                </h3>
                {suppliers.length > 0 && (
                     <FilterSelect 
                        label="Proveedor" 
                        name="supplier" 
                        value={filters.supplier} 
                        options={[...suppliers.map(s => s.name)]} 
                        onChange={handleFilterChange} 
                        onAdd={() => {}} // Cannot add from here
                        canAdd={false}
                    />
                 )}
                <FilterSelect label="Foco" name="foco" value={filters.foco} options={dynamicFilterOptions.foco} onChange={handleFilterChange} onAdd={onAddFilterOption} canAdd={canAddOptions} />
                <FilterSelect label="Adición" name="adicion" value={filters.adicion} options={dynamicFilterOptions.adicion} onChange={handleFilterChange} onAdd={onAddFilterOption} disabled={filters.foco === 'Monofocal'} canAdd={canAddOptions} />
                <FilterSelect label="Diámetro" name="diametro" value={filters.diametro} options={dynamicFilterOptions.diametro} onChange={handleFilterChange} onAdd={onAddFilterOption} canAdd={canAddOptions} />
            </div>
            <div className="space-y-4">
                <h3 className="font-semibold text-gray-700 text-base border-b pb-2 flex items-center gap-2">
                    <i className="fa-solid fa-layer-group text-purple-600"></i>
                    Propiedades del Material
                </h3>
                <FilterSelect label="Material" name="material" value={filters.material} options={dynamicFilterOptions.material} onChange={handleFilterChange} onAdd={onAddFilterOption} canAdd={canAddOptions} />
                <FilterSelect label="Índice Refracción" name="indiceRefraccion" value={filters.indiceRefraccion} options={dynamicFilterOptions.indiceRefraccion} onChange={handleFilterChange} onAdd={onAddFilterOption} canAdd={canAddOptions} />
            </div>
            <div className="space-y-4">
                <h3 className="font-semibold text-gray-700 text-base border-b pb-2 flex items-center gap-2">
                    <i className="fa-solid fa-shield-alt text-teal-600"></i>
                    Tratamientos y Color
                </h3>
                <FilterSelect label="Tratamiento" name="tratamiento" value={filters.tratamiento} options={dynamicFilterOptions.tratamiento} onChange={handleFilterChange} onAdd={onAddFilterOption} disabled={isTratamientoDisabled} canAdd={canAddOptions} />
                <FilterSelect label="Color" name="color" value={filters.color} options={dynamicFilterOptions.color} onChange={handleFilterChange} onAdd={onAddFilterOption} disabled={isColorDisabled} canAdd={canAddOptions} />
                <FilterSelect label="Fotocromático" name="fotocromatico" value={filters.fotocromatico} options={dynamicFilterOptions.fotocromatico} onChange={handleFilterChange} onAdd={onAddFilterOption} disabled={isFotocromaticoDisabled} canAdd={canAddOptions} />
            </div>
        </div>
    );
};

export default CrystalDefinition;