import React, { useEffect, useCallback, useRef } from 'react';

interface RangeSliderProps {
    label: string;
    options: string[]; // Array of string values like '-1.00', '-0.75'
    value: { min: string; max: string };
    onChange: (newValue: { min: string; max: string }) => void;
    trackColor?: string;
    thumbColor?: string;
}

const RangeSlider: React.FC<RangeSliderProps> = ({
    label,
    options,
    value,
    onChange,
    trackColor = '#3b82f6', // blue-500
    thumbColor = '#ffffff', // white
}) => {
    const minValRef = useRef<HTMLInputElement>(null);
    const maxValRef = useRef<HTMLInputElement>(null);
    const rangeRef = useRef<HTMLDivElement>(null);

    const getIndex = useCallback((val: string) => {
        const index = options.indexOf(val);
        return index === -1 ? 0 : index;
    }, [options]);

    // 1. Get indices for the min and max NUMERIC values.
    // Handles cases where the options array is sorted descending (e.g., 8.00 to -12.00).
    const valueMinIdx = getIndex(value.min); // e.g., index 80 for value '-12.00'
    const valueMaxIdx = getIndex(value.max); // e.g., index 0 for value '8.00'

    // 2. Determine which index is for the LEFT thumb (lower index value) and which for the RIGHT thumb (higher index value).
    // This separates the UI position from the numeric value.
    const thumbLeftIdx = Math.min(valueMinIdx, valueMaxIdx);
    const thumbRightIdx = Math.max(valueMinIdx, valueMaxIdx);

    const handleThumbLeftChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        // Ensure the left thumb doesn't cross the right thumb
        const newLeftIdx = Math.min(Number(event.target.value), thumbRightIdx - 1);
        
        const newLeftValue = options[newLeftIdx];
        const currentRightValue = options[thumbRightIdx];
        
        const num1 = parseFloat(newLeftValue);
        const num2 = parseFloat(currentRightValue);

        // Report the new min/max numeric values to the parent
        onChange({ min: Math.min(num1, num2).toFixed(2), max: Math.max(num1, num2).toFixed(2) });
    };

    const handleThumbRightChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        // Ensure the right thumb doesn't cross the left thumb
        const newRightIdx = Math.max(Number(event.target.value), thumbLeftIdx + 1);

        const currentLeftValue = options[thumbLeftIdx];
        const newRightValue = options[newRightIdx];
        
        const num1 = parseFloat(currentLeftValue);
        const num2 = parseFloat(newRightValue);
        
        onChange({ min: Math.min(num1, num2).toFixed(2), max: Math.max(num1, num2).toFixed(2) });
    };

    const getPercent = useCallback((index: number) =>
        options.length > 1 ? Math.round((index / (options.length - 1)) * 100) : 0,
        [options.length]
    );

    useEffect(() => {
        if (rangeRef.current) {
            const minPercent = getPercent(thumbLeftIdx);
            const maxPercent = getPercent(thumbRightIdx);
            
            rangeRef.current.style.setProperty('--min-percent', `${minPercent}%`);
            rangeRef.current.style.setProperty('--max-percent', `${maxPercent}%`);
            rangeRef.current.style.setProperty('--track-color', trackColor);
            rangeRef.current.style.setProperty('--thumb-color', thumbColor);
        }
    }, [thumbLeftIdx, thumbRightIdx, getPercent, trackColor, thumbColor]);

    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <div className="relative h-12 flex items-center">
                <div 
                    ref={rangeRef}
                    className="relative w-full h-2 rounded-md"
                    style={{
                        background: `linear-gradient(to right, #d1d5db var(--min-percent), var(--track-color, #3b82f6) var(--min-percent), var(--track-color, #3b82f6) var(--max-percent), #d1d5db var(--max-percent))`
                    }}
                >
                    <input
                        type="range"
                        ref={minValRef}
                        min="0"
                        max={options.length - 1}
                        value={thumbLeftIdx}
                        onChange={handleThumbLeftChange}
                        className="range-slider__range"
                        aria-label={`${label} límite izquierdo`}
                        style={{ zIndex: 4 }} // Ensures this thumb can be grabbed
                    />
                    <input
                        type="range"
                        ref={maxValRef}
                        min="0"
                        max={options.length - 1}
                        value={thumbRightIdx}
                        onChange={handleThumbRightChange}
                        className="range-slider__range"
                        aria-label={`${label} límite derecho`}
                        style={{ zIndex: 5 }} // Higher z-index to be on top if they overlap
                    />
                </div>
            </div>
             <div className="flex justify-between mt-2 text-sm font-semibold">
                <span className="px-2 py-1 bg-gray-200 text-gray-800 rounded-md">{options[thumbLeftIdx]}</span>
                <span className="px-2 py-1 bg-gray-200 text-gray-800 rounded-md">{options[thumbRightIdx]}</span>
            </div>
        </div>
    );
};

export default RangeSlider;