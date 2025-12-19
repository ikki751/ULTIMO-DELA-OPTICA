
import React, { useState } from 'react';
import { hexToRgba } from '../../utils/colorUtils';
import { User } from '../../types';

interface NavItem {
    name: string;
    icon: React.ReactNode;
    category?: string;
    subItems?: NavItem[];
}

interface SidebarProps {
  setActivePage: (page: string, data?: any) => void;
  activePage: string;
  logoUrl: string | null;
  themeColor: string;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  currentUser: User;
  navItems: NavItem[];
  isCashSessionOpen: boolean;
}

const BLOCKED_PAGES_WHEN_CASH_CLOSED = ['Punto de Venta', 'Taller', 'Ventas', 'Cobrar Saldos', 'Cotizaciones', 'Compras', 'Mermas'];

const Sidebar: React.FC<SidebarProps> = ({ setActivePage, activePage, logoUrl, themeColor, isOpen, currentUser, navItems, isCashSessionOpen }) => {
  
  const [openMenu, setOpenMenu] = useState<string | null>(() => {
    // Keep the menu open if an active sub-item is selected
    const parent = navItems.find(item => item.subItems?.some(sub => sub.name === activePage));
    return parent ? parent.name : null;
  });
    
  const hasGlobalPermissions = currentUser.role === 'Master' || currentUser.role === 'Super Administrador';

  // Filter out items that are now in the user menu (Configuración is handled there, but we keep it in list for structure, just filtering display)
  const visibleNavItems = navItems.filter(item => item.name !== 'Configuración');
  
  const checkIsDisabled = (navItemName: string) => {
    if (currentUser.role === 'Master' || isCashSessionOpen) return false;
    return BLOCKED_PAGES_WHEN_CASH_CLOSED.includes(navItemName);
  };

  let lastCategory = '';

  return (
    <div className={`
      w-64 bg-white shadow-lg flex flex-col shrink-0
      fixed inset-y-0 left-0 z-30
      transform transition-transform duration-300 ease-in-out
      md:relative md:translate-x-0
      ${isOpen ? 'translate-x-0' : '-translate-x-full'}
    `}>
      <div className="flex items-center justify-center h-20 border-b px-4">
        {logoUrl ? (
          <img src={logoUrl} alt="Logo Bono Ópticas" className="h-16 w-auto object-contain" />
        ) : (
          <>
            <i className="fa-solid fa-eye text-3xl" style={{ color: themeColor }}></i>
            <h1 className="text-2xl font-bold ml-3 text-gray-800">Bono Ópticas</h1>
          </>
        )}
      </div>
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item) => {
          if ((item.name === 'Sucursales' || item.name === 'Inquilinos') && !hasGlobalPermissions) {
              return null;
          }

          // NEW LOGIC: Access control for Atención Especialista
          if (item.name === 'Atención Especialista') {
             if (currentUser.role !== 'Super Administrador' && currentUser.role !== 'Óptico' && currentUser.role !== 'Especialista') {
                 return null;
             }
          }

          // Determine if we need to render a category header
          const showCategory = item.category && item.category !== lastCategory;
          if (item.category) lastCategory = item.category;

          const menuItem = (
            <React.Fragment key={item.name}>
                {showCategory && (
                    <div className="px-2 mt-5 mb-2 text-xs font-bold text-gray-400 uppercase tracking-wider">
                        {item.category}
                    </div>
                )}
                {item.subItems ? (
                    <div>
                        <button 
                            onClick={() => setOpenMenu(openMenu === item.name ? null : item.name)} 
                            className={`flex items-center w-full px-4 py-2 rounded-lg transition-colors duration-200 ${
                                item.subItems.some(sub => sub.name === activePage) 
                                    ? 'font-semibold' 
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-700 font-medium'
                            }`} 
                            style={item.subItems.some(sub => sub.name === activePage) ? { 
                                backgroundColor: hexToRgba(themeColor, 0.1), 
                                color: themeColor 
                            } : {}}
                        >
                            <span className="w-6 text-center">{item.icon}</span>
                            <span className="ml-4 flex-1 text-left">{item.name}</span>
                            <i className={`fa-solid fa-chevron-down text-xs transform transition-transform ${openMenu === item.name ? 'rotate-180' : ''}`}></i>
                        </button>
                        {openMenu === item.name && (
                            <div className="pl-6 mt-1 space-y-1 border-l-2 border-gray-200 ml-6 animate-fade-in-down">
                                {item.subItems.map(subItem => {
                                    const isSubActive = subItem.name === activePage;
                                    const isDisabled = checkIsDisabled(subItem.name);
                                    const subLinkClasses = `flex items-center w-full px-4 py-2 rounded-lg transition-colors duration-200 text-sm ${
                                        isSubActive 
                                            ? 'font-semibold' 
                                            : isDisabled
                                                ? 'text-gray-400 cursor-not-allowed'
                                                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700 font-medium'
                                    }`;
                                    const subActiveStyle = isSubActive ? { color: themeColor } : {};
                                    return (
                                        <a
                                            key={subItem.name}
                                            href="#"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                if (isDisabled) return;
                                                setActivePage(subItem.name);
                                            }}
                                            className={subLinkClasses}
                                            style={subActiveStyle}
                                            aria-disabled={isDisabled}
                                            title={isDisabled ? 'Abra la caja para acceder' : ''}
                                        >
                                            <span className="w-6 text-center">{subItem.icon}</span>
                                            <span className="ml-3">{subItem.name}</span>
                                        </a>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : (
                    <a
                        href="#"
                        onClick={(e) => {
                            e.preventDefault();
                            if (checkIsDisabled(item.name)) return;
                            setActivePage(item.name);
                        }}
                        className={`flex items-center px-4 py-2 rounded-lg transition-colors duration-200 ${
                            item.name === activePage
                                ? 'font-semibold'
                                : checkIsDisabled(item.name)
                                    ? 'text-gray-400 cursor-not-allowed'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-700 font-medium'
                        }`}
                        style={item.name === activePage ? { 
                            backgroundColor: hexToRgba(themeColor, 0.1), 
                            color: themeColor 
                        } : {}}
                        aria-disabled={checkIsDisabled(item.name)}
                        title={checkIsDisabled(item.name) ? 'Abra la caja para acceder' : ''}
                    >
                        <span className="w-6 text-center">{item.icon}</span>
                        <span className="ml-4">{item.name}</span>
                    </a>
                )}
            </React.Fragment>
          );
          
          return menuItem;
        })}
      </nav>
    </div>
  );
};

export default Sidebar;