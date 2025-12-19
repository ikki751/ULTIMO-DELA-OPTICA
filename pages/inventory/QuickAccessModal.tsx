import React, { useState, useMemo } from 'react';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';

interface GridInfo {
    key: string;
    totalStock: number;
    uniqueGraduations: number;
}

interface QuickAccessModalProps {
    isOpen: boolean;
    onClose: () => void;
    grids: GridInfo[];
    onSelect: (key: string) => void;
}

const formatGridKey = (key: string): string => {
    const [foco, material, , , tratamiento, diametro, , indice] = key.split('|');
    const parts = [foco, material, tratamiento, `(${indice} / ${diametro}mm)`].filter(p => p && p !== 'Sin Tratamiento' && p !== '0');
    return parts.join(' ');
};

export const QuickAccessModal: React.FC<QuickAccessModalProps> = ({ isOpen, onClose, grids, onSelect }) => {
    const [searchTerm, setSearchTerm] = useState('');

    const filteredGrids = useMemo(() => {
        if (!searchTerm.trim()) {
            return grids;
        }
        const lowerCaseSearch = searchTerm.toLowerCase();
        return grids.filter(grid => 
            formatGridKey(grid.key).toLowerCase().includes(lowerCaseSearch) ||
            grid.key.toLowerCase().includes(lowerCaseSearch)
        );
    }, [grids, searchTerm]);

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Acceso Rápido a Grillas con Stock"
            footer={null}
        >
            <div className="space-y-4">
                <Input
                    icon={<i className="fa-solid fa-search"></i>}
                    placeholder="Filtrar grillas..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />

                <div className="max-h-96 overflow-y-auto pr-2 -mr-2">
                    {filteredGrids.length > 0 ? (
                        <ul className="space-y-2">
                            {filteredGrids.map(grid => (
                                <li key={grid.key}>
                                    <button
                                        onClick={() => onSelect(grid.key)}
                                        className="w-full text-left p-3 bg-white border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                    >
                                        <p className="font-semibold text-gray-800">{formatGridKey(grid.key)}</p>
                                        <div className="flex justify-between text-sm text-gray-500 mt-1">
                                            <span>
                                                <i className="fa-solid fa-boxes-stacked mr-2"></i>
                                                {grid.totalStock} unidades
                                            </span>
                                            <span>
                                                <i className="fa-solid fa-th mr-2"></i>
                                                {grid.uniqueGraduations} graduaciones
                                            </span>
                                        </div>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="text-center py-10 text-gray-500">
                            <p>No se encontraron grillas con los filtros aplicados.</p>
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
};