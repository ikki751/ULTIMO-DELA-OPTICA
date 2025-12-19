import React from 'react';

interface InfoTooltipProps {
  text: string | React.ReactNode;
  className?: string;
  widthClass?: string;
}

const InfoTooltip: React.FC<InfoTooltipProps> = ({ text, className = '', widthClass = 'w-64' }) => {
  return (
    <div className={`relative flex items-center group ${className}`}>
      <i className="fa-solid fa-circle-info text-gray-400 hover:text-blue-500 cursor-pointer transition-colors"></i>
      <div className={`absolute bottom-full mb-2 p-3 bg-gray-800 text-white text-sm rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10 transform -translate-x-1/2 left-1/2 ${widthClass}`}>
        {text}
        <svg className="absolute text-gray-800 h-2 w-full left-0 top-full" x="0px" y="0px" viewBox="0 0 255 255">
            <polygon className="fill-current" points="0,0 127.5,127.5 255,0"/>
        </svg>
      </div>
    </div>
  );
};

export default InfoTooltip;
