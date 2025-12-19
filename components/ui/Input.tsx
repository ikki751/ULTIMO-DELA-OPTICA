
import React from 'react';
import InfoTooltip from './InfoTooltip';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  icon?: React.ReactNode;
  endIcon?: React.ReactNode;
  onEndIconClick?: () => void;
  containerClassName?: string;
  tooltip?: string | React.ReactNode;
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ label, id, icon, endIcon, onEndIconClick, containerClassName = '', tooltip, error, className, ...props }, ref) => {
  const inputClassName = `block w-full rounded-md shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 ${icon ? 'pl-10' : ''} ${endIcon ? 'pr-10' : ''} ${error ? 'border-red-500 ring-1 ring-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'}`;
    
  return (
    <div className={containerClassName}>
      {label && (
        <div className="flex items-center gap-2 mb-1">
          <label htmlFor={id} className="block text-base font-medium text-gray-600">
            {label}
          </label>
          {tooltip && <InfoTooltip text={tooltip} />}
        </div>
      )}
      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <span className="text-gray-400 sm:text-base">{icon}</span>
          </div>
        )}
        <input
          id={id}
          ref={ref}
          className={`${inputClassName} ${className || ''}`}
          {...props}
        />
        {endIcon && (
          <div 
            className={`absolute inset-y-0 right-0 flex items-center pr-3 ${onEndIconClick ? 'cursor-pointer hover:text-gray-600' : 'pointer-events-none'}`}
            onClick={onEndIconClick}
          >
            <span className="text-gray-400 sm:text-base">{endIcon}</span>
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
});

export default Input;
