import React, { useState } from 'react';
import type { ColorInfo } from './types';
import { formatCurrency } from '../../utils/formatter';

type Action = 'setStock' | 'addStock' | 'clearStock' | 'applyColor' | 'setSalePrice' | 'setPromoEligible';

interface BatchEditPanelProps {
  selectionCount: number;
  colors: ColorInfo[];
  onAction: (action: Action, value?: number | string | 'remove' | boolean) => void;
  onClose: () => void;
  salePriceColors: ColorInfo[];
}

export const BatchEditPanel: React.FC<BatchEditPanelProps> = ({ selectionCount, colors, onAction, onClose, salePriceColors }) => {
    const [inputValue, setInputValue] = useState('');

    const handleInputAction = (action: 'setStock' | 'addStock') => {
        const numValue = parseInt(inputValue, 10);
        if (inputValue.trim() === '' || isNaN(numValue)) {
            alert('Por favor, ingrese un número válido.');
            return;
        }
        onAction(action, numValue);
    };

    return (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 bg-white rounded-lg shadow-2xl p-3 flex flex-wrap items-center gap-4 animate-fade-in-up border border-gray-300">
            <button onClick={onClose} className="absolute -top-3 -right-3 bg-gray-700 text-white rounded-full h-7 w-7 flex items-center justify-center hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-500" aria-label="Cerrar panel de edición">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <div className="font-semibold text-gray-700 pr-4 border-r">
                <span className="bg-blue-100 text-blue-800 text-base font-bold px-3 py-1 rounded-md">{selectionCount}</span> celdas seleccionadas
            </div>

            <div className="flex items-center gap-2">
                <input
                    type="number"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder="Valor"
                    className="w-24 p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 text-sm bg-white text-gray-900"
                    aria-label="Valor para aplicar en lote"
                />
                <button onClick={() => handleInputAction('setStock')} className="px-3 py-2 text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-md transition-colors">Fijar Stock</button>
                <button onClick={() => handleInputAction('addStock')} className="px-3 py-2 text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-md transition-colors">Añadir Stock</button>
            </div>
            
            <div className="border-l pl-4 flex items-center gap-2">
                 <select 
                    onChange={(e) => {
                        if(e.target.value) onAction('applyColor', e.target.value)
                    }} 
                    className="p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white text-gray-900"
                    defaultValue=""
                 >
                    <option value="" disabled>Aplicar costo...</option>
                    {colors.map(c => <option key={c.value} value={c.value}>{c.name}</option>)}
                </select>
                <select 
                    onChange={(e) => {
                       if (e.target.value) onAction('setSalePrice', e.target.value)
                    }} 
                    className="p-2 border border-gray-300 rounded-md text-sm shadow-sm focus:ring-blue-500 focus:border-blue-500 bg-white text-gray-900"
                    defaultValue=""
                >
                    <option value="" disabled>Aplicar p. venta...</option>
                    <option value="remove">Quitar Precio</option>
                    {salePriceColors.map(c => <option key={c.name} value={c.value}>{c.name} ({formatCurrency(c.price)})</option>)}
                </select>
                <button onClick={() => onAction('clearStock')} className="px-3 py-2 text-sm font-medium bg-red-100 text-red-700 hover:bg-red-200 rounded-md transition-colors">Vaciar Stock</button>
            </div>

             <div className="border-l pl-4 flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Afecto a Promo:</span>
                <button onClick={() => onAction('setPromoEligible', true)} className="px-3 py-2 text-sm font-medium bg-green-100 text-green-700 hover:bg-green-200 rounded-md transition-colors flex items-center gap-1"><i className="fa-solid fa-star"></i> Activar</button>
                <button onClick={() => onAction('setPromoEligible', false)} className="px-3 py-2 text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-md transition-colors flex items-center gap-1"><i className="fa-regular fa-star"></i> Desactivar</button>
            </div>
        </div>
    );
};