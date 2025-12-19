
import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { GridData, ActiveCell, ColorInfo } from './types';
import { formatCurrency } from '../../utils/formatter';

interface InventoryGridProps {
  gridData: GridData;
  sphereValues: string[];
  cylinderValues: string[];
  colors: ColorInfo[];
  activeCell: ActiveCell | null;
  onStockChange: (sph: string, cyl: string, newStock: number) => void;
  onSetActiveCell: (cell: ActiveCell | null) => void;
  sortConfig: { key: 'sphere' | 'stock'; column?: string; direction: 'asc' | 'desc' };
  onSort: (key: 'sphere' | 'stock', column?: string) => void;
  onCellMouseDown: (sph: string, cyl: string) => void;
  onCellMouseEnter: (sph: string, cyl: string) => void;
  onGridMouseUp: () => void;
  selection: { start: ActiveCell | null; end: ActiveCell | null };
  isHeatmapView: boolean;
}

const StockInput: React.FC<{
    sph: string;
    cyl: string;
    initialStock: number;
    onStockChange: (sph: string, cyl: string, newStock: number) => void;
    onBlur: () => void;
}> = ({ sph, cyl, initialStock, onStockChange, onBlur }) => {
    const [stock, setStock] = useState(initialStock.toString());
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setStock(e.target.value);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleSubmit();
        } else if (e.key === 'Escape') {
            onBlur();
        }
    };
    
    const handleSubmit = () => {
        const newStock = parseInt(stock, 10);
        if (!isNaN(newStock) && newStock >= 0) {
            onStockChange(sph, cyl, newStock);
        }
        onBlur();
    };

    return (
        <input
            ref={inputRef}
            type="number"
            value={stock}
            onChange={handleChange}
            onBlur={handleSubmit}
            onKeyDown={handleKeyDown}
            className="w-16 text-center bg-white border border-blue-500 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900"
            min="0"
        />
    );
};

const SortIcon = ({ direction }: { direction: 'asc' | 'desc' }) => {
    return direction === 'asc' ? (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 inline-block ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" />
        </svg>
    ) : (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 inline-block ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
        </svg>
    );
};


export const InventoryGrid: React.FC<InventoryGridProps> = ({
  gridData,
  sphereValues,
  cylinderValues,
  colors,
  activeCell,
  onStockChange,
  onSetActiveCell,
  sortConfig,
  onSort,
  onCellMouseDown,
  onCellMouseEnter,
  onGridMouseUp,
  selection,
  isHeatmapView,
}) => {
  
  const criticalStock = gridData._metadata?.criticalStock ?? 5;

  const isCellSelected = useMemo(() => {
    if (!selection.start || !selection.end) return () => false;

    const sphMap = new Map(sphereValues.map((sph, i) => [sph, i]));
    const cylMap = new Map(cylinderValues.map((cyl, i) => [cyl, i]));

    const startSphIndex = sphMap.get(selection.start.sph);
    const endSphIndex = sphMap.get(selection.end.sph);
    const startCylIndex = cylMap.get(selection.start.cyl);
    const endCylIndex = cylMap.get(selection.end.cyl);

    if (startSphIndex === undefined || endSphIndex === undefined || startCylIndex === undefined || endCylIndex === undefined) return () => false;

    const minRow = Math.min(startSphIndex as number, endSphIndex as number);
    const maxRow = Math.max(startSphIndex as number, endSphIndex as number);
    const minCol = Math.min(startCylIndex as number, endCylIndex as number);
    const maxCol = Math.max(startCylIndex as number, endCylIndex as number);

    return (sph: string, cyl: string) => {
        const row = sphMap.get(sph);
        const col = cylMap.get(cyl);
        if (row === undefined || col === undefined) return false;
        return (row as number) >= minRow && (row as number) <= maxRow && (col as number) >= minCol && (col as number) <= maxCol;
    };
  }, [selection, sphereValues, cylinderValues]);

  const getHeatmapStyle = (stock: number | undefined): React.CSSProperties => {
    if (stock === undefined || stock <= 0) {
      return { backgroundColor: 'transparent', color: '#4b5563' }; // gray-600
    }
    const LOW_STOCK = criticalStock;
    const HIGH_STOCK = Math.max(20, criticalStock * 4); // Dynamic high range

    if (stock <= LOW_STOCK) {
      // From red-100 to red-300
      const intensity = Math.min(1, stock / Math.max(1, LOW_STOCK));
      const alpha = 0.4 + (1 - intensity) * 0.5; // Less stock = more intense red
      return { backgroundColor: `rgba(254, 202, 202, ${alpha})`, color: '#b91c1c' }; // bg-red-200, text-red-700
    } else if (stock > LOW_STOCK && stock < HIGH_STOCK) {
       // From yellow-100 to yellow-300
      const intensity = (stock - LOW_STOCK) / (HIGH_STOCK - LOW_STOCK);
      const alpha = 0.4 + intensity * 0.5;
      return { backgroundColor: `rgba(254, 249, 195, ${alpha})`, color: '#a16207' }; // bg-yellow-200, text-yellow-700
    } else {
      // From green-100 to green-400
      const intensity = Math.min(1, (stock - HIGH_STOCK) / 30); // Cap at 50 for max intensity
      const alpha = 0.5 + intensity * 0.5;
      return { backgroundColor: `rgba(167, 243, 208, ${alpha})`, color: '#047857' }; // bg-green-300, text-green-800
    }
  };


  if (sphereValues.length === 0 || cylinderValues.length === 0) {
    return (
      <div className="text-center py-10 text-gray-500">
        <p>No se encontraron resultados para la búsqueda.</p>
        <p className="text-sm">Intente con otra Esfera o Cilindro.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto relative user-select-none">
      <table 
        className="min-w-full border-collapse border border-gray-200"
        onMouseUp={onGridMouseUp}
        onMouseLeave={onGridMouseUp}
      >
        <thead>
          <tr className="bg-gray-100">
            <th 
                className="sticky left-0 bg-blue-100 z-10 p-2 border border-gray-300 font-semibold text-blue-800 text-sm cursor-pointer select-none hover:bg-blue-200 transition-colors"
                onClick={() => onSort('sphere')}
            >
                ESF / CIL
                {sortConfig?.key === 'sphere' && <SortIcon direction={sortConfig.direction} />}
            </th>
            {cylinderValues.map(cyl => (
              <th 
                key={cyl} 
                className="p-2 border border-gray-300 font-semibold text-orange-800 text-sm cursor-pointer select-none bg-orange-100 hover:bg-orange-200 transition-colors"
                onClick={() => onSort('stock', cyl)}
              >
                {cyl}
                {sortConfig?.key === 'stock' && sortConfig.column === cyl && <SortIcon direction={sortConfig.direction} />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sphereValues.map(sph => (
            <tr key={sph} className="hover:bg-gray-50">
              <th className="sticky left-0 bg-blue-100 z-10 p-2 border border-gray-300 font-semibold text-blue-800 text-sm">{sph}</th>
              {cylinderValues.map(cyl => {
                // @ts-ignore: Dynamic access to CylinderData based on string key
                const cellData = gridData?.[sph]?.[cyl];
                const isActive = activeCell?.sph === sph && activeCell?.cyl === cyl;
                const isSelected = isCellSelected(sph, cyl);
                
                const colorInfo = colors.find(c => c.value === cellData?.color);
                
                const style: React.CSSProperties = isHeatmapView 
                    ? getHeatmapStyle(cellData?.stock)
                    : { 
                        backgroundColor: cellData?.color || 'transparent',
                        color: colorInfo?.textColor || '#1f2937' // text-gray-800
                      };
                
                if (cellData?.salePriceColor) {
                  // FIX: Cast style object to any to allow borderBottom property
                  (style as any).borderBottom = `3px solid ${cellData.salePriceColor}`;
                }
                
                const costPrice = colorInfo ? colorInfo.price : 0;
                const salePriceText = cellData?.salePrice !== undefined ? formatCurrency(cellData.salePrice) : 'N/A';
                const tooltip = `Graduación: ${sph} / ${cyl}\nStock: ${cellData?.stock || 0}\nCosto: ${formatCurrency(costPrice)}\nVenta: ${salePriceText}`;

                return (
                  <td
                    key={cyl}
                    onMouseDown={() => onCellMouseDown(sph, cyl)}
                    onMouseEnter={() => onCellMouseEnter(sph, cyl)}
                    className={`p-0 border text-center text-sm cursor-pointer h-14 font-semibold relative ${isSelected ? 'selection-overlay' : ''} ${isActive ? 'active-cell-highlight' : 'border-gray-200'}`}
                    style={style}
                    title={tooltip}
                  >
                    {cellData?.isPromoEligible && (
                        <i className="fa-solid fa-star text-yellow-400 absolute top-1 right-1 text-xs z-10" title="Elegible para Promoción"></i>
                    )}
                    <div className="w-full h-full flex items-center justify-center flex-col p-1 leading-tight">
                    {isActive ? (
                        <StockInput
                            sph={sph}
                            cyl={cyl}
                            initialStock={cellData?.stock || 0}
                            onStockChange={onStockChange}
                            onBlur={() => onSetActiveCell(null)}
                        />
                    ) : (
                      <>
                        <span className="font-semibold">{cellData?.stock > 0 ? cellData.stock : ''}</span>
                        {cellData?.salePrice !== undefined && cellData.color && (
                            <span className="text-xs font-normal opacity-80">{formatCurrency(cellData.salePrice)}</span>
                        )}
                      </>
                    )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <style>{`
        .user-select-none {
          -webkit-user-select: none;
          -moz-user-select: none;
          -ms-user-select: none;
          user-select: none;
        }
        .selection-overlay {
          background-color: rgba(59, 130, 246, 0.2);
          box-shadow: inset 0 0 0 1px rgba(59, 130, 246, 0.5);
        }
        .active-cell-highlight {
          position: relative;
          z-index: 10;
          box-shadow: 0 0 0 2px #3B82F6 inset;
        }
      `}</style>
    </div>
  );
};

export default InventoryGrid;
