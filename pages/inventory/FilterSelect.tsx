import React, { useState, useRef, useEffect } from 'react';

// FIX: Converted to a React.FC component to correctly handle React's special `key` prop and resolve type inference issues in loops.
interface FilterSelectProps {
  label: string;
  name: string;
  value: string;
  options: string[];
  onChange: (filterName: string, value: string) => void;
  onAdd: (filterName: string, newOption: string) => void;
  disabled?: boolean;
  canAdd?: boolean;
}

const FilterSelect: React.FC<FilterSelectProps> = ({ label, name, value, options, onChange, onAdd, disabled = false, canAdd = true }) => {
    const [showAddInput, setShowAddInput] = useState(false);
    const [newOption, setNewOption] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (showAddInput) {
            inputRef.current?.focus();
        }
    }, [showAddInput]);

    const handleAdd = () => {
        const trimmedOption = newOption.trim();
        if (trimmedOption && !options.includes(trimmedOption)) {
            onAdd(name, trimmedOption);
        }
        setNewOption('');
        setShowAddInput(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            handleAdd();
        } else if (e.key === 'Escape') {
            setNewOption('');
            setShowAddInput(false);
        }
    };

    return (
        <div className="flex flex-col space-y-1">
            <label htmlFor={name} className="text-sm font-medium text-gray-600">{label}</label>
            <div className="relative">
                <select
                    id={name}
                    name={name}
                    value={value}
                    onChange={(e) => onChange(name, e.target.value)}
                    disabled={disabled}
                    className="w-full p-2 pr-8 border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition bg-white text-gray-900 disabled:bg-gray-100 disabled:cursor-not-allowed appearance-none"
                >
                    {options.map(option => (
                        <option key={option} value={option}>{option}</option>
                    ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
            </div>
            {canAdd && !showAddInput ? (
                 <button 
                    onClick={() => setShowAddInput(true)}
                    className="text-xs text-blue-600 hover:text-blue-800 text-left mt-1"
                    aria-label={`Añadir nueva opción a ${label}`}
                >
                    + Añadir opción
                </button>
            ) : (canAdd && showAddInput) ? (
                <div className="mt-1">
                    <input
                        ref={inputRef}
                        type="text"
                        value={newOption}
                        onChange={(e) => setNewOption(e.target.value)}
                        onKeyDown={handleKeyDown}
                        onBlur={handleAdd}
                        placeholder="Nueva opción y Enter"
                        className="w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm bg-white text-gray-900"
                    />
                </div>
            ) : null}
        </div>
    );
};

export default FilterSelect;