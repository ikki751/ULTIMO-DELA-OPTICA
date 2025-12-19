import React, { useState, useMemo, useEffect } from 'react';
import { GridHeader } from './GridHeader';
import { ColorPalette } from '../../components/inventory/ColorPalette';
import { InventoryGrid } from './InventoryGrid';
import { HowToUse } from './HowToUse';
import { Dashboard } from './Dashboard';
import { BatchEditPanel } from './BatchEditPanel';
import { QuickAccessModal } from './QuickAccessModal';
import type { ContactLensFilters, InventoryData, GridData, ActiveCell, CellData, ColorInfo, CylinderData } from './types';
import { SPHERE_VALUES, CYLINDER_VALUES } from './constants';
import FilterSelect from './FilterSelect';
import Card from '../../components/ui/Card';
import RangeSlider from '../../components/ui/RangeSlider';
import SalePricePalette from './SalePricePalette';

// FIX: Added 'setPromoEligible' to the Action type to allow batch editing of promotion eligibility.
type Action = 'setStock' | 'addStock' | 'clearStock' | 'applyColor' | 'setSalePrice' | 'setPromoEligible';

interface ContactLensGridManagerProps {
  inventoryData: InventoryData;
  setInventoryData: React.Dispatch<React.SetStateAction<InventoryData>>;
  colors: ColorInfo[];
  setColors: React.Dispatch<React.SetStateAction<ColorInfo[]>>;
  filterOptions: Record<keyof ContactLensFilters, string[]>;
  setFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof ContactLensFilters, string[]>>>;
  filters: ContactLensFilters;
  setFilters: React.Dispatch<React.SetStateAction<ContactLensFilters>>;
}

const filterLabels: Record<keyof ContactLensFilters, string> = {
    foco: 'Foco',
    material: 'Material',
    marca: 'Marca',
    nombreProducto: 'Nombre del Producto',
    dk: 'DK (Permeabilidad O₂)',
    color: 'Color',
    curvaBase: 'Curva Base',
    diametro: 'Diámetro',
    especial: 'Tipo Especial',
    adicion: 'Adición',
};

const generateRange = (start: number, end: number, step: number): number[] => {
    const arr = [];
    // Handle floating point inaccuracies
    const precision = Math.max(
        (String(start).split('.')[1] || '').length,
        (String(end).split('.')[1] || '').length,
        (String(step).split('.')[1] || '').length
    );
    const factor = Math.pow(10, precision);
    const startScaled = Math.round(start * factor);
    const endScaled = Math.round(end * factor);
    const stepScaled = Math.round(step * factor);

    for (let i = startScaled; i <= endScaled; i += stepScaled) {
        arr.push(i / factor);
    }
    return arr;
};


export const ContactLensGridManager: React.FC<ContactLensGridManagerProps> = ({
  inventoryData,
  setInventoryData,
  colors,
  setColors,
  filterOptions,
  setFilterOptions,
  filters,
  setFilters,
}) => {
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showDashboard, setShowDashboard] = useState<boolean>(false);
  const [isQuickAccessOpen, setIsQuickAccessOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [dragMode, setDragMode] = useState<'paint' | 'select' | null>(null);
  const [selection, setSelection] = useState<{ start: ActiveCell | null; end: ActiveCell | null }>({ start: null, end: null });
  const [showBatchPanel, setShowBatchPanel] = useState<boolean>(false);

  const [sortConfig, setSortConfig] = useState<{ key: 'sphere' | 'stock'; column?: string; direction: 'asc' | 'desc' }>({ key: 'sphere', direction: 'desc' });
  const [isHeatmapView, setIsHeatmapView] = useState(false);
  
  const [rangeLimits, setRangeLimits] = useState({
    sphMin: '-12.00',
    sphMax: '8.00',
    cylMin: '-6.00',
    cylMax: '0.00'
  });

  const [salePriceColors, setSalePriceColors] = useState<ColorInfo[]>([
    { name: 'Venta Normal', value: '#FBCFE8', textColor: 'text-pink-900', price: 45000 }, // pink-200
    { name: 'Oferta', value: '#A7F3D0', textColor: 'text-emerald-900', price: 39990 }, // emerald-200
  ]);
  const [selectedSalePriceColor, setSelectedSalePriceColor] = useState<string | 'remove' | null>(null);

  const handleRangeChange = (type: 'sph' | 'cyl', newRange: { min: string, max: string }) => {
      if (type === 'sph') {
          setRangeLimits(prev => ({ ...prev, sphMin: newRange.min, sphMax: newRange.max }));
      } else {
          setRangeLimits(prev => ({ ...prev, cylMin: newRange.min, cylMax: newRange.max }));
      }
  };
  
  const dynamicFilterOptions = useMemo(() => {
    const newOptions: Record<keyof ContactLensFilters, string[]> = { ...filterOptions };

    // Foco -> Material
    if (filters.foco === 'Bifocal' || filters.foco === 'Multifocal') {
        newOptions.material = filterOptions.material.filter(m => m !== 'Semi-Rígido');
    } else {
        newOptions.material = filterOptions.material;
    }

    // Material -> DK
    if (filters.material === 'Semi-Rígido') {
        newOptions.dk = generateRange(30, 160, 1).map(String);
    } else if (filters.material === 'Blando Hidrogel') {
        newOptions.dk = generateRange(8, 30, 1).map(String);
    } else if (filters.material === 'Blando Hidrogel de Silicona') {
        newOptions.dk = generateRange(86, 175, 1).map(String);
    } else {
        newOptions.dk = []; // No options if material not selected
    }

    // Material -> Curva Base
    if (filters.material === 'Semi-Rígido') {
        newOptions.curvaBase = generateRange(6.0, 8.8, 0.1).map(v => v.toFixed(2));
    } else if (filters.material.includes('Blando')) {
        newOptions.curvaBase = generateRange(8.0, 9.5, 0.1).map(v => v.toFixed(2));
    } else {
        newOptions.curvaBase = [];
    }

    // Material -> Diámetro
    if (filters.material === 'Semi-Rígido') {
        newOptions.diametro = generateRange(8.5, 10.5, 0.1).map(v => v.toFixed(1));
    } else if (filters.material.includes('Blando')) {
        newOptions.diametro = generateRange(13.8, 14.5, 0.1).map(v => v.toFixed(1));
    } else {
        newOptions.diametro = [];
    }
    
    // Foco -> Adición
    if (filters.foco === 'Bifocal' || filters.foco === 'Multifocal') {
        newOptions.adicion = filterOptions.adicion.filter(a => a !== '0');
    } else { // Monofocal
        newOptions.adicion = ['0'];
    }

    return newOptions;
}, [filters.foco, filters.material, filterOptions]);

useEffect(() => {
    const updates: Partial<ContactLensFilters> = {};

    // Check each filter against its new dynamic options
    (Object.keys(filters) as Array<keyof ContactLensFilters>).forEach(key => {
        const currentOptions = dynamicFilterOptions[key];
        // If the current value is not in the new list of valid options, reset it
        if (currentOptions && currentOptions.length > 0 && !currentOptions.includes(filters[key])) {
            updates[key] = currentOptions[0]; // Reset to the first valid option
        }
    });
    
    // Specific check for Adicion when switching to Bifocal/Multifocal
    if ((filters.foco === 'Bifocal' || filters.foco === 'Multifocal') && filters.adicion === '0') {
        updates.adicion = dynamicFilterOptions.adicion[0];
    }

    if (Object.keys(updates).length > 0) {
        setFilters(prev => ({ ...prev, ...updates }));
    }
}, [filters, dynamicFilterOptions, setFilters]);

  
  const clearSelectionAndPanel = () => {
      setShowBatchPanel(false);
      setSelection({ start: null, end: null }); 
  };
  
  useEffect(() => {
    clearSelectionAndPanel();
  }, [filters]);


  const currentGridKey = useMemo(() => {
    // Ensure consistent key order
    return (Object.keys(filters) as Array<keyof ContactLensFilters>)
      .sort()
      .map(key => filters[key])
      .join('|');
  }, [filters]);
  
  const availableGrids = useMemo(() => {
    return Object.entries(inventoryData)
      .map(([key, gridData]) => {
        let totalStock = 0;
        let uniqueGraduations = 0;
        Object.values(gridData as GridData).forEach(cyls => {
            Object.values(cyls as CylinderData).forEach(cell => {
                if (cell && (cell as CellData).stock > 0) {
                    totalStock += (cell as CellData).stock;
                    uniqueGraduations++;
                }
            });
        });
        return { key, totalStock, uniqueGraduations };
      })
      .filter(grid => grid.totalStock > 0)
      .sort((a, b) => b.totalStock - a.totalStock);
  }, [inventoryData]);

  const currentGridData: GridData = useMemo(() => {
    return inventoryData[currentGridKey] || {};
  }, [inventoryData, currentGridKey]);
  
  const criticalStock = useMemo(() => {
    return (currentGridData as GridData)._metadata?.criticalStock ?? 5;
  }, [currentGridData]);

  const handleCriticalStockChange = (newCriticalStock: number) => {
    setInventoryData(prevData => {
        const newData = JSON.parse(JSON.stringify(prevData));
        const grid = newData[currentGridKey] || {};
        
        if (!grid._metadata) {
            grid._metadata = {};
        }
        grid._metadata.criticalStock = newCriticalStock >= 0 ? newCriticalStock : 0;
        newData[currentGridKey] = grid;

        return newData;
    });
  };

  const { filteredSphereValues, filteredCylinderValues } = useMemo(() => {
    // 1. Filter by range
    const sphMinNum = parseFloat(rangeLimits.sphMin);
    const sphMaxNum = parseFloat(rangeLimits.sphMax);
    const cylMinNum = parseFloat(rangeLimits.cylMin);
    const cylMaxNum = parseFloat(rangeLimits.cylMax);

    let rangedSpheres = SPHERE_VALUES.filter(sph => {
        const val = parseFloat(sph);
        return val >= sphMinNum && val <= sphMaxNum;
    });
    let rangedCylinders = CYLINDER_VALUES.filter(cyl => {
        const val = parseFloat(cyl);
        return val >= cylMinNum && val <= cylMaxNum;
    });

    // 2. Filter by search query (if exists)
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return { filteredSphereValues: rangedSpheres, filteredCylinderValues: rangedCylinders };
    }
    
    const parts = query.split(/\s+/);
    const sphereQuery = parts[0];
    const cylinderQuery = parts.length > 1 ? parts[1] : null;

    const searchedSpheres = rangedSpheres.filter(sph => sph.toLowerCase().startsWith(sphereQuery));
    const searchedCylinders = cylinderQuery
      ? rangedCylinders.filter(cyl => cyl.toLowerCase().startsWith(cylinderQuery))
      : rangedCylinders;

    return { filteredSphereValues: searchedSpheres, filteredCylinderValues: searchedCylinders };
  }, [searchQuery, rangeLimits]);

  const { sortedSphereValues, sortedCylinderValues } = useMemo(() => {
    const newSortedSphereValues = [...filteredSphereValues];
    const newSortedCylinderValues = [...filteredCylinderValues];

    const directionMultiplier = sortConfig.direction === 'asc' ? 1 : -1;

    if (sortConfig.key === 'sphere') {
      newSortedSphereValues.sort((a, b) => (parseFloat(a) - parseFloat(b)) * directionMultiplier);
    } else if (sortConfig.key === 'stock' && sortConfig.column) {
      const cyl = sortConfig.column;
      newSortedSphereValues.sort((sphA, sphB) => {
        const stockA = currentGridData?.[sphA]?.[cyl]?.stock ?? -Infinity;
        const stockB = currentGridData?.[sphB]?.[cyl]?.stock ?? -Infinity;
        
        if (stockA !== stockB) {
          return (stockA - stockB) * directionMultiplier;
        }

        return parseFloat(sphB) - parseFloat(sphA);
      });
    }

    return { sortedSphereValues: newSortedSphereValues, sortedCylinderValues: newSortedCylinderValues };
  }, [filteredSphereValues, filteredCylinderValues, sortConfig, currentGridData]);

  const selectedCells = useMemo(() => {
      if (!selection.start || !selection.end) return [];

      const startSphIndex = sortedSphereValues.indexOf(selection.start.sph);
      const endSphIndex = sortedSphereValues.indexOf(selection.end.sph);
      const startCylIndex = sortedCylinderValues.indexOf(selection.start.cyl);
      const endCylIndex = sortedCylinderValues.indexOf(selection.end.cyl);

      if ([startSphIndex, endSphIndex, startCylIndex, endCylIndex].includes(-1)) return [];

      const minSphIndex = Math.min(startSphIndex, endSphIndex);
      const maxSphIndex = Math.max(startSphIndex, endSphIndex);
      const minCylIndex = Math.min(startCylIndex, endCylIndex);
      const maxCylIndex = Math.max(startCylIndex, endCylIndex);

      const cells: ActiveCell[] = [];
      for (let i = minSphIndex; i <= maxSphIndex; i++) {
          for (let j = minCylIndex; j <= maxCylIndex; j++) {
              cells.push({ sph: sortedSphereValues[i], cyl: sortedCylinderValues[j] });
          }
      }
      return cells;
  }, [selection, sortedSphereValues, sortedCylinderValues]);

  const handleFilterChange = (filterName: keyof ContactLensFilters, value: string) => {
    setFilters(prevFilters => ({
      ...prevFilters,
      [filterName]: value,
    }));
    setActiveCell(null);
  };

  const handleAddFilterOption = (filterName: keyof ContactLensFilters, newOption: string) => {
    setFilterOptions(prevOptions => {
        const currentOptions = prevOptions[filterName] || [];
        if (currentOptions.includes(newOption)) return prevOptions; // Avoid duplicates
        return {
            ...prevOptions,
            [filterName]: [...currentOptions, newOption].sort()
        };
    });
    handleFilterChange(filterName, newOption);
  };
  
  const handleSelectGrid = (key: string) => {
    const values = key.split('|');
    const sortedKeys = (Object.keys(filters) as Array<keyof ContactLensFilters>).sort();
    
    const newFilters: Partial<ContactLensFilters> = {};
    sortedKeys.forEach((k, i) => {
        if (values[i] !== undefined) {
             (newFilters as any)[k] = values[i];
        }
    });

    setFilters(prev => ({ ...prev, ...newFilters as ContactLensFilters }));
    setIsQuickAccessOpen(false);
  };

  const handleColorSelect = (colorValue: string | null) => {
    setSelectedColor(colorValue);
    setSelectedSalePriceColor(null);
    setActiveCell(null);
  };
  
  const handleSalePriceColorSelect = (color: string | 'remove' | null) => {
    setSelectedSalePriceColor(color);
    setSelectedColor(null);
    setActiveCell(null);
  };

  const handleColorPriceChange = (colorValue: string, newPrice: number) => {
    setColors(prevColors =>
      prevColors.map(c =>
        c.value === colorValue ? { ...c, price: newPrice } : c
      )
    );
  };
  
  const handleAddColor = (newColorData: Omit<ColorInfo, 'textColor'>) => {
    const getTextColor = (hex: string): string => {
        if (!hex || hex.length < 7) return 'text-gray-900'; // Default for safety
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.5 ? 'text-gray-900' : 'text-white';
    };

    const newCompleteColor: ColorInfo = {
        ...newColorData,
        textColor: getTextColor(newColorData.value),
    };

    setColors(prevColors => [...prevColors, newCompleteColor]);
  };

  const handleSalePriceColorPriceChange = (colorValue: string, newPrice: number) => {
    setSalePriceColors(prevColors =>
      prevColors.map(c =>
        c.value === colorValue ? { ...c, price: newPrice } : c
      )
    );

    // Also update all cells in the inventory that use this sale price color
    setInventoryData(prevData => {
        const newData = JSON.parse(JSON.stringify(prevData)); // Deep copy for safety
        
        Object.values(newData).forEach((grid) => {
            Object.values(grid as GridData).forEach((cyls) => {
                Object.values(cyls as CylinderData).forEach((cell) => {
                    if (cell && (cell as CellData).salePriceColor === colorValue) {
                        (cell as CellData).salePrice = newPrice;
                    }
                });
            });
        });
        
        return newData;
    });
  };

  const handleAddSalePriceColor = (newColorData: Omit<ColorInfo, 'textColor'>) => {
     const getTextColor = (hex: string): string => {
        if (!hex || hex.length < 7) return 'text-gray-900';
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.5 ? 'text-gray-900' : 'text-white';
    };
    const newCompleteColor: ColorInfo = {
        ...newColorData,
        textColor: getTextColor(newColorData.value),
    };
    setSalePriceColors(prevColors => [...prevColors, newCompleteColor]);
  };

  const applyPaint = (sph: string, cyl: string) => {
    if (selectedColor === null && selectedSalePriceColor === null) return;
    
    setInventoryData(prevData => {
      const newGridData = JSON.parse(JSON.stringify(prevData));
      const grid = newGridData[currentGridKey] || {};
      newGridData[currentGridKey] = grid;

      if (!grid[sph]) grid[sph] = {};
      const cell: CellData = grid[sph][cyl] || { stock: 0, color: '' };

      if (selectedSalePriceColor !== null) {
          if (cell.color) { // Can only set sale price on an existing lens (with a cost color)
              if (selectedSalePriceColor === 'remove') {
                  if (cell.salePrice === undefined) return prevData; // No change
                  delete cell.salePrice;
                  delete cell.salePriceColor;
              } else {
                  const colorInfo = salePriceColors.find(c => c.value === selectedSalePriceColor);
                  if (colorInfo) {
                       if (cell.salePrice === colorInfo.price && cell.salePriceColor === colorInfo.value) return prevData; // No change
                       cell.salePrice = colorInfo.price;
                       cell.salePriceColor = colorInfo.value;
                  }
              }
          }
      } else if (selectedColor !== null) {
          if (cell.color === selectedColor) return prevData; // No change
          cell.color = selectedColor;
          if (selectedColor === '') {
              cell.stock = 0;
              delete cell.salePrice;
              delete cell.salePriceColor;
          }
      }
      
      grid[sph][cyl] = cell;
      return newGridData;
    });
  };

  const handleStockChange = (sph: string, cyl: string, newStock: number) => {
    setInventoryData(prevData => {
      const currentGrid = prevData[currentGridKey];
      // FIX: Assert as CylinderData as sph will be a sphere value, not a metadata key.
      const currentSphere = currentGrid ? currentGrid[sph] as CylinderData : undefined;
      const currentCell = (currentSphere && currentSphere[cyl]) || { stock: 0, color: '' };
  
      return {
        ...prevData,
        [currentGridKey]: {
          ...(currentGrid ?? {}),
          [sph]: {
            ...(currentSphere ?? {}),
            [cyl]: {
              ...currentCell,
              stock: newStock,
            },
          },
        },
      };
    });
  };

  const handleSort = (key: 'sphere' | 'stock', column?: string) => {
    setSortConfig(prevConfig => {
      const isSameSort = prevConfig.key === key && prevConfig.column === column;
      if (isSameSort) {
        return { ...prevConfig, direction: prevConfig.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, column, direction: key === 'stock' ? 'desc' : 'asc' };
    });
  };
  
    const handleCellMouseDown = (sph: string, cyl: string) => {
        setShowBatchPanel(false);
        setSelection({ start: null, end: null }); 

        if (selectedColor !== null || selectedSalePriceColor !== null) {
            setDragMode('paint');
            applyPaint(sph, cyl);
        } else {
            setDragMode('select');
            setSelection({ start: { sph, cyl }, end: { sph, cyl } });
        }
    };

    const handleCellMouseEnter = (sph: string, cyl: string) => {
        if (dragMode === 'paint') {
            applyPaint(sph, cyl);
        } else if (dragMode === 'select') {
            setSelection(prev => ({ ...prev, end: { sph, cyl } }));
        }
    };

    const handleGridMouseUp = () => {
        if (dragMode === 'select' && selection.start && selection.end) {
            const isSingleCellClick = selection.start.sph === selection.end.sph && selection.start.cyl === selection.end.cyl;
            if (isSingleCellClick) {
                const cellData = currentGridData?.[selection.start.sph]?.[selection.start.cyl];
                if (cellData && cellData.color) {
                   setActiveCell(selection.start);
                }
                setSelection({ start: null, end: null });
            } else {
                setShowBatchPanel(true);
                setActiveCell(null);
            }
        }
        setDragMode(null);
    };

    // Fix: Corrected the implementation of handleBatchAction to match LensGridManager, including adding the missing return statement.
    const handleBatchAction = (action: Action, value?: number | string | 'remove' | boolean) => {
        setInventoryData(prevData => {
            const newData = { ...prevData };
            const newGrid: GridData = { ...(newData[currentGridKey] || {}) };
            newData[currentGridKey] = newGrid;
    
            selectedCells.forEach(({ sph, cyl }) => {
                if (!newGrid[sph]) newGrid[sph] = {};
                // FIX: The type of newGrid[sph] is too broad. This asserts that for a given sphere key,
                // the data is CylinderData or undefined, creating a safe, mutable copy.
                const sphereDataToCopy = newGrid[sph] as CylinderData | undefined;
                const newSphereData: CylinderData = { ...(sphereDataToCopy || {}) };
                newGrid[sph] = newSphereData;
                
                const prevCell = newSphereData[cyl] || { stock: 0, color: '' };
                const newCell = { ...prevCell } as CellData;
    
                switch(action) {
                    case 'setStock':
                        if (typeof value === 'number' && newCell.color) newCell.stock = value;
                        break;
                    case 'addStock':
                        if (typeof value === 'number' && newCell.color) newCell.stock = Math.max(0, (newCell.stock || 0) + value);
                        break;
                    case 'clearStock':
                        if (newCell.color) newCell.stock = 0;
                        break;
                    case 'applyColor':
                        if (typeof value === 'string') {
                             newCell.color = value;
                             if(value === '') {
                                 newCell.stock = 0;
                                 delete newCell.salePrice;
                                 delete newCell.salePriceColor;
                             }
                        }
                        break;
                    case 'setSalePrice':
                        if (newCell.color) { // only on available lenses
                            if (value === 'remove') {
                                delete newCell.salePrice;
                                delete newCell.salePriceColor;
                            } else if (typeof value === 'string') { // It's a color hex now
                                const colorInfo = salePriceColors.find(c => c.value === value);
                                if (colorInfo) {
                                    newCell.salePrice = colorInfo.price;
                                    newCell.salePriceColor = colorInfo.value;
                                }
                            }
                        }
                        break;
                    case 'setPromoEligible':
                        if (typeof value === 'boolean' && newCell.color) {
                            newCell.isPromoEligible = value;
                        }
                        break;
                }
                newSphereData[cyl] = newCell;
            });
    
            return newData;
        });
    };

  const mainContentVisible = !showDashboard;

  // Fix: Added a return statement to wrap the JSX, resolving the React.FC type error.
  return (
    <div className="bg-gray-50 min-h-screen -m-8">
      <GridHeader 
        onToggleHelp={() => setShowHelp(!showHelp)} 
        onExportCSV={() => {}} // Placeholder
        onImportCSV={() => {}} // Placeholder
        onToggleDashboard={() => setShowDashboard(!showDashboard)}
        onToggleQuickAccess={() => setIsQuickAccessOpen(true)}
      />
      <main className="p-4 sm:p-6 lg:p-8 space-y-6">
        {showHelp && <HowToUse onClose={() => setShowHelp(false)} />}
        {showDashboard && <Dashboard inventoryData={inventoryData} colors={colors} onClose={() => setShowDashboard(false)} />}
        
        <QuickAccessModal 
            isOpen={isQuickAccessOpen}
            onClose={() => setIsQuickAccessOpen(false)}
            grids={availableGrids}
            onSelect={handleSelectGrid}
        />

        {mainContentVisible && (
          <>
            <Card title="Configuración de Lente de Contacto">
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {(Object.keys(filterLabels) as Array<keyof ContactLensFilters>).map(key => (
                      <FilterSelect
                          key={key}
                          label={filterLabels[key]}
                          name={key}
                          value={filters[key]}
                          options={dynamicFilterOptions[key] || []}
                          onChange={(name, value) => handleFilterChange(name as keyof ContactLensFilters, value)}
                          onAdd={(name, newOption) => handleAddFilterOption(name as keyof ContactLensFilters, newOption)}
                          disabled={!dynamicFilterOptions[key] || dynamicFilterOptions[key].length === 0}
                          canAdd={['nombreProducto'].includes(key)}
                      />
                  ))}
              </div>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg shadow-sm">
                    <ColorPalette
                        colors={colors}
                        selectedColor={selectedColor}
                        onColorSelect={handleColorSelect}
                        onPriceChange={handleColorPriceChange}
                        onAddColor={handleAddColor}
                        criticalStock={criticalStock}
                        onCriticalStockChange={handleCriticalStockChange}
                    />
                </div>
                 <div className="bg-white p-6 rounded-lg shadow-sm">
                    <SalePricePalette
                        salePriceColors={salePriceColors}
                        selectedSalePriceColor={selectedSalePriceColor}
                        onSalePriceColorSelect={handleSalePriceColorSelect}
                        onPriceChange={handleSalePriceColorPriceChange}
                        onAddColor={handleAddSalePriceColor}
                    />
                </div>
            </div>

            <Card title="Opciones de Visualización de Grilla">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
                    <RangeSlider
                        label="Rango de Esfera (ESF)"
                        options={SPHERE_VALUES}
                        value={{ min: rangeLimits.sphMin, max: rangeLimits.sphMax }}
                        onChange={(newRange) => handleRangeChange('sph', newRange)}
                        trackColor="#3b82f6"
                        thumbColor="#dbeafe"
                    />
                    <RangeSlider
                        label="Rango de Cilindro (CYL)"
                        options={CYLINDER_VALUES}
                        value={{ min: rangeLimits.cylMin, max: rangeLimits.cylMax }}
                        onChange={(newRange) => handleRangeChange('cyl', newRange)}
                        trackColor="#f97316"
                        thumbColor="#ffedd5"
                    />
                </div>
            </Card>

            <div className="bg-white p-6 rounded-lg shadow-sm overflow-x-auto">
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold text-gray-800">Grilla de Stock</h2>
                     <div className="flex items-center space-x-2">
                        <label htmlFor="heatmap-toggle-cl" className="text-sm font-medium text-gray-700">Vista de Mapa de Calor</label>
                        <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                            <input
                                type="checkbox"
                                name="heatmap-toggle-cl"
                                id="heatmap-toggle-cl"
                                checked={isHeatmapView}
                                onChange={() => setIsHeatmapView(!isHeatmapView)}
                                className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                                style={{'--theme-color': '#10b981'} as any}
                            />
                            <label htmlFor="heatmap-toggle-cl" className="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 cursor-pointer"></label>
                        </div>
                    </div>
                </div>
              <InventoryGrid
                gridData={currentGridData}
                sphereValues={sortedSphereValues}
                cylinderValues={sortedCylinderValues}
                colors={colors}
                activeCell={activeCell}
                onStockChange={handleStockChange}
                onSetActiveCell={setActiveCell}
                sortConfig={sortConfig}
                onSort={handleSort}
                onCellMouseDown={handleCellMouseDown}
                onCellMouseEnter={handleCellMouseEnter}
                onGridMouseUp={handleGridMouseUp}
                selection={selection}
                isHeatmapView={isHeatmapView}
              />
            </div>
          </>
        )}
        {showBatchPanel && selectedCells.length > 0 && (
          <BatchEditPanel
            selectionCount={selectedCells.length}
            colors={colors}
            onAction={handleBatchAction}
            onClose={clearSelectionAndPanel}
            salePriceColors={salePriceColors}
          />
        )}
      </main>
       <style>{`
          .toggle-checkbox:checked {
              right: 0;
              border-color: var(--theme-color);
          }
          .toggle-checkbox:checked + .toggle-label {
              background-color: var(--theme-color);
          }
      `}</style>
    </div>
  );
};
