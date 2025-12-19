import React, { useState, useMemo, useEffect, useRef } from 'react';
import { GridHeader } from './GridHeader';
import { InventoryGrid } from './InventoryGrid';
import { HowToUse } from './HowToUse';
import { Dashboard } from './Dashboard';
import { BatchEditPanel } from './BatchEditPanel';
import { QuickAccessModal } from './QuickAccessModal';
import type { LensFilters, InventoryData, GridData, ActiveCell, CellData, ColorInfo, CylinderData } from './types';
import { getInitialInventoryData, SPHERE_VALUES, CYLINDER_VALUES, INITIAL_COLORS } from './constants';
import Card from '../../components/ui/Card';
import RangeSlider from '../../components/ui/RangeSlider';
import CrystalDefinition from '../../components/inventory/CrystalDefinition';
import SalePricePalette from './SalePricePalette';
import InfoTooltip from '../../components/ui/InfoTooltip';
import { ColorPalette } from '../../components/inventory/ColorPalette';
import { Supplier } from '../../types';

type Action = 'setStock' | 'addStock' | 'clearStock' | 'applyColor' | 'setSalePrice' | 'setPromoEligible';

interface LensGridManagerProps {
  inventoryData: InventoryData;
  setInventoryData: React.Dispatch<React.SetStateAction<InventoryData>>;
  colors: ColorInfo[];
  setColors: React.Dispatch<React.SetStateAction<ColorInfo[]>>;
  filterOptions: Record<keyof LensFilters, string[]>;
  setFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof LensFilters, string[]>>>;
  filters: LensFilters;
  setFilters: React.Dispatch<React.SetStateAction<LensFilters>>;
  suppliers: Supplier[];
}


const LensGridManager: React.FC<LensGridManagerProps> = ({
  inventoryData,
  setInventoryData,
  colors,
  setColors,
  filterOptions,
  setFilterOptions,
  filters,
  setFilters,
  suppliers,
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

  const handleFiltersChange = (updates: Partial<LensFilters>) => {
    setFilters(prev => ({...prev, ...updates}));
  };

  const handleAddFilterOption = (filterName: keyof LensFilters, newOption: string) => {
    setFilterOptions(prev => {
        const currentOptions = prev[filterName] || [];
        if (currentOptions.includes(newOption)) return prev;
        return {
            ...prev,
            [filterName]: [...currentOptions, newOption]
        };
    });
    handleFiltersChange({ [filterName]: newOption });
  };
  
  const clearSelectionAndPanel = () => {
      setShowBatchPanel(false);
      setSelection({ start: null, end: null }); 
  };
  
  useEffect(() => {
    clearSelectionAndPanel();
  }, [filters]);


  const currentGridKey = useMemo(() => {
    return (Object.keys(filters) as Array<keyof LensFilters>)
      .sort()
      .map(key => filters[key])
      .join('|');
  }, [filters]);
  
  const availableGrids = useMemo(() => {
    return Object.entries(inventoryData)
      .map(([key, gridData]) => {
        let totalStock = 0;
        let uniqueGraduations = 0;
        Object.entries(gridData as GridData).forEach(([sph, cyls]) => {
            if (sph === '_metadata') return;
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
    return currentGridData._metadata?.criticalStock ?? 5; // Default to 5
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

  const isCurrentConfigPromoEligible = useMemo(() => {
    if (!currentGridData || Object.keys(currentGridData).length === 0) return false;
    // Check if at least one defined cell in the current grid is marked as eligible.
    // This represents the state of the whole configuration.
    for (const sph in currentGridData) {
      if(sph === '_metadata') continue;
      for (const cyl in currentGridData[sph]) {
        if (currentGridData[sph][cyl]?.isPromoEligible) {
          return true;
        }
      }
    }
    return false;
  }, [currentGridData]);

  const handleTogglePromoEligibility = (e: React.ChangeEvent<HTMLInputElement>) => {
    const isEligible = e.target.checked;

    setInventoryData(prevData => {
      // Deep copy to avoid mutation
      const newData = JSON.parse(JSON.stringify(prevData));
      const gridToUpdate = newData[currentGridKey];

      if (!gridToUpdate) {
        // This case is unlikely if the checkbox is visible, but good for safety.
        return prevData;
      }

      let hasChanged = false;
      // Apply the eligibility to all existing cells in this grid configuration
      for (const sph in gridToUpdate) {
        if(sph === '_metadata') continue;
        for (const cyl in gridToUpdate[sph]) {
          const cell = gridToUpdate[sph][cyl];
          // Only apply to existing lenses that have a color/cost defined
          if (cell && cell.color) { 
            if (cell.isPromoEligible !== isEligible) {
              cell.isPromoEligible = isEligible;
              hasChanged = true;
            }
          }
        }
      }
      
      // Only return a new object if something actually changed
      return hasChanged ? newData : prevData;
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

  const handleSelectGrid = (key: string) => {
    const values = key.split('|');
    const sortedKeys = (Object.keys(filters) as Array<keyof LensFilters>).sort();
    
    const newFilters: Partial<LensFilters> = {};
    sortedKeys.forEach((k, i) => {
        if (values[i] !== undefined) {
             (newFilters as any)[k] = values[i];
        }
    });

    setFilters(prev => ({ ...prev, ...newFilters as LensFilters }));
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
      const currentSphere = currentGrid ? currentGrid[sph] : undefined;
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

    const handleBatchAction = (action: Action, value?: number | string | 'remove' | boolean) => {
        setInventoryData(prevData => {
            // This is a deep copy. For large inventories, a more performant approach
            // like Immer might be better, but for this scale, it's safer and simpler.
            const newData = JSON.parse(JSON.stringify(prevData));
            const gridToUpdate = newData[currentGridKey];

            if (!gridToUpdate) return prevData; // No grid to update

            selectedCells.forEach(({ sph, cyl }) => {
                if (!gridToUpdate[sph]) gridToUpdate[sph] = {};
                
                const prevCell = gridToUpdate[sph][cyl] || { stock: 0, color: '' };
                const newCell = { ...prevCell };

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
                             if(value === '') { // If applying "eraser"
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
                gridToUpdate[sph][cyl] = newCell;
            });
            return newData;
        });
    };

  const mainContentVisible = !showDashboard;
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
            <Card title="Configuración de Lente">
              <CrystalDefinition
                filters={filters}
                onFiltersChange={handleFiltersChange}
                filterOptions={filterOptions}
                onAddFilterOption={handleAddFilterOption}
                canAddOptions={false} // For now, let's keep it simple
                suppliers={suppliers}
              />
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
                 <div className="mt-4 pt-4 border-t flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="promo-eligible"
                      checked={isCurrentConfigPromoEligible}
                      onChange={handleTogglePromoEligibility}
                      className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <label htmlFor="promo-eligible" className="font-semibold text-gray-700 flex items-center gap-2">
                        Afecto a Promoción
                        <InfoTooltip text="Marque esta opción si los lentes con esta configuración son elegibles para ser parte de una promoción (ej: 'Armazón + Cristales')." />
                    </label>
                  </div>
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
                      <label htmlFor="heatmap-toggle" className="text-sm font-medium text-gray-700">Vista de Mapa de Calor</label>
                      <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                          <input
                              type="checkbox"
                              name="heatmap-toggle"
                              id="heatmap-toggle"
                              checked={isHeatmapView}
                              onChange={() => setIsHeatmapView(!isHeatmapView)}
                              className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                              style={{'--theme-color': '#10b981'} as any}
                          />
                          <label htmlFor="heatmap-toggle" className="toggle-label block overflow-hidden h-6 rounded-full bg-gray-300 cursor-pointer"></label>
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

export default LensGridManager;