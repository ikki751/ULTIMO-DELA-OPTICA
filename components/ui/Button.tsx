import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'danger-ghost';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  isLoading?: boolean;
  themeColor?: string;
}

const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  className = '', 
  isLoading = false, 
  themeColor,
  style,
  disabled, 
  ...props 
}) => {
  const baseClasses = 'rounded-lg font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-200 ease-in-out flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed';

  const sizeClasses = {
    sm: 'px-2 py-1 text-base',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg'
  };

  const finalStyle: React.CSSProperties = { ...style };
  let variantClassName = '';

  switch (variant) {
    case 'primary':
      variantClassName = 'text-white hover:brightness-95';
      if (themeColor) {
        // FIX: Cast style object to any to allow backgroundColor property
        (finalStyle as any).backgroundColor = themeColor;
        (finalStyle as any)['--tw-ring-color'] = themeColor;
      } else {
        variantClassName += ' bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500';
      }
      break;
    case 'secondary':
      variantClassName = 'bg-gray-200 text-gray-800 hover:bg-gray-300 focus:ring-gray-400';
      break;
    case 'danger':
      variantClassName = 'bg-red-700 text-white hover:bg-red-800 focus:ring-red-600';
      break;
    case 'ghost':
      variantClassName = 'bg-transparent hover:bg-gray-500/10';
      if (themeColor) {
        // FIX: Cast style object to any to allow color property
        (finalStyle as any).color = themeColor;
        (finalStyle as any)['--tw-ring-color'] = themeColor;
      } else {
        variantClassName += ' text-indigo-600 hover:bg-indigo-50 focus:ring-indigo-500';
      }
      break;
    case 'danger-ghost':
        variantClassName = 'bg-transparent text-red-600 hover:bg-red-100 focus:ring-red-500';
        break;
    default:
        variantClassName = 'bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500';
        break;
  }
  
  const finalClassName = `${baseClasses} ${sizeClasses[size]} ${variantClassName} ${className}`;

  return (
    <button
      className={finalClassName}
      style={finalStyle}
      disabled={isLoading || disabled}
      {...props}
    >
      {isLoading ? (
        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      ) : children}
    </button>
  );
};

export default Button;