import React from 'react';

interface StepperInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'step'> {
    name: string;
    value: string;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    step?: number;
    error?: string;
}

const StepperInput: React.FC<StepperInputProps> = ({
    name,
    value,
    onChange,
    step = 0.25,
    min,
    max,
    placeholder = '',
    disabled = false,
    className = '',
    error,
}) => {
    const handleStep = (direction: 'up' | 'down') => {
        if (disabled) return;

        const numStep = Number(step);
        if (isNaN(numStep)) return;

        const currentValue = parseFloat(value);
        const numericValue = isNaN(currentValue) ? 0 : currentValue;
        
        let newValue = numericValue + (direction === 'up' ? numStep : -numStep);
        
        const numMin = min !== undefined ? Number(min) : -Infinity;
        const numMax = max !== undefined ? Number(max) : Infinity;

        if (!isNaN(numMin)) newValue = Math.max(numMin, newValue);
        if (!isNaN(numMax)) newValue = Math.min(numMax, newValue);

        const stepString = String(numStep);
        const decimalPlaces = stepString.includes('.') ? stepString.split('.')[1].length : 0;
        const formattedValue = newValue.toFixed(decimalPlaces);

        const simulatedEvent = {
            target: {
                name,
                value: formattedValue,
            },
        } as React.ChangeEvent<HTMLInputElement>;
        onChange(simulatedEvent);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        const numMin = min !== undefined ? Number(min) : -Infinity;
        const numMax = max !== undefined ? Number(max) : Infinity;
    
        let currentValue = parseFloat(e.target.value);
    
        if (isNaN(currentValue)) {
            // If input is invalid (e.g., "abc", "-"), clear it.
            // If it was already empty, it will remain empty and just trigger parent validation.
            if (e.target.value.trim() !== '') {
                const simulatedEvent = {
                    target: { name, value: '' },
                } as React.ChangeEvent<HTMLInputElement>;
                onChange(simulatedEvent);
            } else {
                onChange(e); // Propagate empty value change
            }
            return;
        }
    
        // If it's a valid number, proceed with clamping and formatting.
        let clampedValue = currentValue;
        if (clampedValue < numMin) {
            clampedValue = numMin;
        } else if (clampedValue > numMax) {
            clampedValue = numMax;
        }
    
        const stepString = String(step);
        const decimalPlaces = stepString.includes('.') ? stepString.split('.')[1].length : 0;
        const formattedValue = clampedValue.toFixed(decimalPlaces);
    
        // Only trigger onChange if the value has been clamped or needs formatting
        if (e.target.value.trim() !== formattedValue) {
             const simulatedEvent = {
                target: { name, value: formattedValue },
            } as React.ChangeEvent<HTMLInputElement>;
            onChange(simulatedEvent);
        } else {
            // Also trigger validation on blur even if value doesn't change
            onChange(e);
        }
    };

    const internalOnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value: inputValue } = e.target;
        // Allow empty, a single minus sign, or a valid number format.
        // This regex allows typing numbers like '-1.25'.
        if (inputValue === '' || inputValue === '-' || /^-?\d*\.?\d*$/.test(inputValue)) {
             onChange(e);
        }
    };

    return (
        <div className="flex flex-col h-full">
            <div className="relative flex items-center h-full">
                <input
                    type="text"
                    inputMode="decimal"
                    name={name}
                    value={value}
                    onChange={internalOnChange}
                    onBlur={handleBlur}
                    disabled={disabled}
                    className={`${className} pr-8 ${error ? 'border-red-500 ring-1 ring-red-500 placeholder-red-500' : ''}`}
                    placeholder={error ? error : placeholder}
                    autoComplete="off"
                />
                {!disabled && (
                     <div className="absolute right-0.5 top-0 bottom-0 flex flex-col justify-center">
                        <button
                            type="button"
                            onClick={() => handleStep('up')}
                            disabled={disabled || (value !== '' && max !== undefined && parseFloat(value) >= Number(max))}
                            className="h-1/2 px-2 text-gray-400 hover:text-gray-800 disabled:text-gray-300 rounded-t-sm"
                            tabIndex={-1}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" /></svg>
                        </button>
                        <button
                            type="button"
                            onClick={() => handleStep('down')}
                            disabled={disabled || (value !== '' && min !== undefined && parseFloat(value) <= Number(min))}
                            className="h-1/2 px-2 text-gray-400 hover:text-gray-800 disabled:text-gray-300 rounded-b-sm"
                            tabIndex={-1}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" /></svg>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StepperInput;