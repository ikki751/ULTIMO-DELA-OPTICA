
import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  actions?: React.ReactNode;
  style?: React.CSSProperties;
  [key: string]: any; // Allow other props like onClick
}

const Card: React.FC<CardProps> = ({ children, className = '', title, actions, style, ...props }) => {
  return (
    <div className={`bg-white rounded-xl shadow-md overflow-hidden ${className}`} style={style} {...props}>
      {(title || actions) && (
        <div className="p-4 sm:p-5 border-b border-gray-200 flex flex-wrap justify-between items-center gap-2">
          {title && <h3 className="text-xl font-semibold text-gray-800">{title}</h3>}
          {actions && <div className="flex items-center space-x-2">{actions}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5">
        {children}
      </div>
    </div>
  );
};

export default Card;
