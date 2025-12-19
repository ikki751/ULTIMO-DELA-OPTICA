import React, { useState, useEffect, useRef, useMemo } from 'react';
import { User, Branch, Notification, Announcement } from '../../types';
import NotificationPanel from './NotificationPanel';
import AnnouncementsModal from './AnnouncementsModal';

interface HeaderProps {
  title: string;
  setIsSidebarOpen: (isOpen: boolean) => void;
  currentUser: User;
  branches: Branch[];
  selectedBranchId: string | null;
  setSelectedBranchId: (id: string) => void;
  notifications: Notification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onNavigate: (page: string, data?: any) => void;
  onLogout: () => void;
  themeColor: string;
  currentTime: Date;
  announcements: Announcement[];
}

const SEEN_ANNOUNCEMENTS_KEY = 'seen_announcement_ids';

const whiteChevronDown = "data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e";


const BranchSelector: React.FC<{
    currentUser: User;
    branches: Branch[];
    selectedBranchId: string | null;
    setSelectedBranchId: (id: string) => void;
}> = ({ currentUser, branches, selectedBranchId, setSelectedBranchId }) => {
    
    const accessibleBranches = branches.filter(b => currentUser.accessibleBranchIds.includes(b.id));

    if (accessibleBranches.length <= 1) {
        return (
            <div className="flex items-center space-x-2">
                <i className="fa-solid fa-store text-gray-500"></i>
                <span className="font-medium text-gray-700">{accessibleBranches[0]?.name || 'Sin sucursal'}</span>
            </div>
        );
    }
    
    return (
        <div className="relative">
            <i className="fa-solid fa-store text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <select
                value={selectedBranchId || ''}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="pl-9 pr-8 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md shadow-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                style={{
                    backgroundImage: `url("${whiteChevronDown}")`,
                    backgroundPosition: 'right 0.5rem center',
                    backgroundSize: '1.25em 1.25em',
                    backgroundRepeat: 'no-repeat'
                }}
            >
                {accessibleBranches.map(branch => (
                    <option key={branch.id} value={branch.id}>
                        {branch.name}
                    </option>
                ))}
            </select>
        </div>
    );
}

const Header: React.FC<HeaderProps> = ({ title, setIsSidebarOpen, currentUser, branches, selectedBranchId, setSelectedBranchId, notifications, onMarkAsRead, onMarkAllAsRead, onNavigate, onLogout, themeColor, currentTime, announcements }) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;
  
  const notificationPanelRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  
  const hasGlobalPermissions = currentUser.role === 'Master' || currentUser.role === 'Super Administrador' || currentUser.role === 'Administrador';
  
  // --- ANNOUNCEMENT LOGIC ---
  const [isAnnouncementsModalOpen, setIsAnnouncementsModalOpen] = useState(false);
  const [hasNewAnnouncements, setHasNewAnnouncements] = useState(false);
  const announcementsModalRef = useRef<HTMLDivElement>(null);

  // 1. Filter announcements to only show relevant ones (global or targeted to current branch)
  const visibleAnnouncements = useMemo(() => {
    if (!currentUser || currentUser.role === 'Master') {
      return []; // Master user doesn't see announcements in the header.
    }

    return announcements.filter(ann => {
      const isGlobal = !ann.branchIds || ann.branchIds.length === 0;
      const isTargetedAndVisible = ann.branchIds && selectedBranchId && ann.branchIds.includes(selectedBranchId);
      return isGlobal || isTargetedAndVisible;
    });
  }, [announcements, selectedBranchId, currentUser]);

  // 2. Sort the visible announcements by date
  const sortedAnnouncements = useMemo(() => {
    return [...visibleAnnouncements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [visibleAnnouncements]);

  // 3. Check for new announcements against the visible list
  useEffect(() => {
    if (currentUser.role === 'Master' || sortedAnnouncements.length === 0) {
        setHasNewAnnouncements(false); // Reset if no relevant announcements
        return;
    }

    try {
        const seenIds = JSON.parse(localStorage.getItem(SEEN_ANNOUNCEMENTS_KEY) || '[]');
        const latestAnnouncementId = sortedAnnouncements[0].id;
        
        if (!seenIds.includes(latestAnnouncementId)) {
            setHasNewAnnouncements(true);
        } else {
            setHasNewAnnouncements(false);
        }
    } catch (e) {
        console.error("Failed to check for new announcements", e);
    }
  }, [sortedAnnouncements, currentUser.role]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (notificationPanelRef.current && !notificationPanelRef.current.contains(event.target as Node)) {
            setIsPanelOpen(false);
        }
        if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
            setIsUserMenuOpen(false);
        }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
        document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleTogglePanel = () => {
    setIsPanelOpen(prev => !prev);
    setIsUserMenuOpen(false);
  }
  
  const handleToggleUserMenu = () => {
      setIsUserMenuOpen(prev => !prev);
      setIsPanelOpen(false);
  }

  const handleOpenAnnouncements = () => {
    setIsAnnouncementsModalOpen(true);
    try {
        const allCurrentIds = sortedAnnouncements.map(a => a.id);
        localStorage.setItem(SEEN_ANNOUNCEMENTS_KEY, JSON.stringify(allCurrentIds));
        setHasNewAnnouncements(false);
    } catch (e) {
        console.error("Failed to save seen announcements", e);
    }
  };

  const handleNavigateAndClose = (page: string, data?: any) => {
    onNavigate(page, data);
    setIsPanelOpen(false);
    setIsUserMenuOpen(false);
  }

  return (
    <>
      <header className="bg-white shadow-sm p-4 flex justify-between items-center border-b border-gray-200 z-10 relative">
        <div className="flex items-center">
            <button className="text-gray-500 hover:text-gray-700 focus:outline-none md:hidden mr-4" onClick={() => setIsSidebarOpen(true)}>
              <i className="fa-solid fa-bars text-xl"></i>
            </button>
            <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
        </div>
        <div className="flex items-center space-x-4">
          {currentUser.role !== 'Master' && (
              <BranchSelector 
                  currentUser={currentUser}
                  branches={branches}
                  selectedBranchId={selectedBranchId}
                  setSelectedBranchId={setSelectedBranchId}
              />
          )}
          <div className="hidden sm:flex items-center gap-2 text-gray-500">
              <i className="fa-solid fa-clock"></i>
              <span className="font-semibold font-mono text-base">{currentTime.toLocaleTimeString('es-CL')}</span>
          </div>
          
          {currentUser.role !== 'Master' && visibleAnnouncements.length > 0 && (
            <div className="relative">
                <button onClick={handleOpenAnnouncements} className="relative p-2 text-gray-500 hover:text-gray-700 focus:outline-none" title="Anuncios y Novedades">
                    <i className="fa-solid fa-bullhorn text-lg"></i>
                    {hasNewAnnouncements && <span className="absolute top-1 right-1 h-3 w-3 bg-red-500 rounded-full border-2 border-white"></span>}
                </button>
            </div>
          )}

          <div className="relative" ref={notificationPanelRef}>
              <button onClick={handleTogglePanel} className="relative p-2 text-gray-500 hover:text-gray-700 focus:outline-none">
                  <i className="fa-solid fa-bell"></i>
                  {unreadCount > 0 && <span className="absolute top-0 right-0 h-4 w-4 bg-red-500 rounded-full text-white text-xs flex items-center justify-center">{unreadCount}</span>}
              </button>
              {isPanelOpen && (
                <NotificationPanel 
                  notifications={notifications}
                  onMarkAsRead={onMarkAsRead}
                  onMarkAllAsRead={onMarkAllAsRead}
                  onNavigate={handleNavigateAndClose}
                  themeColor={themeColor}
                />
              )}
          </div>
          <div className="relative" ref={userMenuRef}>
              <button onClick={handleToggleUserMenu} className="flex items-center space-x-2 cursor-pointer p-1 rounded-md hover:bg-gray-100">
                  <img className="h-9 w-9 rounded-full object-cover" src="https://picsum.photos/100/100" alt="User" />
                  <div>
                      <p className="font-semibold text-sm text-gray-700 text-left">{currentUser.name}</p>
                      <p className="text-xs text-gray-500 text-left">{currentUser.role}</p>
                  </div>
                  <i className="fa-solid fa-chevron-down text-xs text-gray-500"></i>
              </button>
              {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-50 border animate-fade-in-up">
                      {hasGlobalPermissions && (
                          <a 
                              href="#" 
                              onClick={(e) => { e.preventDefault(); handleNavigateAndClose('Configuración'); }} 
                              className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                          >
                              <i className="fa-solid fa-gears w-6 text-center"></i>
                              <span className="ml-2">Configuración</span>
                          </a>
                      )}
                       <a 
                          href="#" 
                          onClick={(e) => { e.preventDefault(); onLogout(); }} 
                          className="flex items-center px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                       >
                          <i className="fa-solid fa-right-from-bracket w-6 text-center"></i>
                          <span className="ml-2">Salir</span>
                      </a>
                  </div>
              )}
          </div>
        </div>
      </header>
      <AnnouncementsModal
        isOpen={isAnnouncementsModalOpen}
        onClose={() => setIsAnnouncementsModalOpen(false)}
        announcements={sortedAnnouncements}
        themeColor={themeColor}
      />
    </>
  );
};

export default Header;