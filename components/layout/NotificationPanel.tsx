
import React from 'react';
import { Notification } from '../../types';
import { formatRelativeTime } from '../../utils/formatter';
import Button from '../ui/Button';

interface NotificationPanelProps {
    notifications: Notification[];
    onNavigate: (page: string, data?: any) => void;
    onMarkAsRead: (id: string) => void;
    onMarkAllAsRead: () => void;
    themeColor: string;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ notifications, onNavigate, onMarkAsRead, onMarkAllAsRead, themeColor }) => {
    
    const getIconForType = (type: Notification['type']) => {
        switch(type) {
            case 'stock': return <i className="fa-solid fa-box-open text-orange-500"></i>;
            case 'order': return <i className="fa-solid fa-check-double text-green-500"></i>;
            case 'appointment': return <i className="fa-solid fa-calendar-check text-blue-500"></i>;
            default: return <i className="fa-solid fa-bell text-gray-500"></i>;
        }
    }

    const handleNotificationClick = (notification: Notification) => {
        onMarkAsRead(notification.id);
        onNavigate(notification.link.page, notification.link.data);
    };
    
    return (
        <div className="absolute right-0 mt-2 w-80 md:w-96 bg-white rounded-lg shadow-xl z-50 overflow-hidden border">
            <div className="p-3 flex justify-between items-center border-b">
                <h4 className="font-bold text-gray-800">Notificaciones</h4>
                {notifications.some(n => !n.read) && (
                     <Button variant="ghost" size="sm" onClick={onMarkAllAsRead} themeColor={themeColor}>
                        Marcar todas como leídas
                    </Button>
                )}
            </div>
            <div className="max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                    <p className="text-center text-gray-500 py-10">No hay notificaciones</p>
                ) : (
                    notifications.map(notification => (
                        <div 
                            key={notification.id}
                            onClick={() => handleNotificationClick(notification)}
                            className={`flex items-start p-3 border-b cursor-pointer transition-colors ${notification.read ? 'bg-white hover:bg-gray-50' : 'bg-blue-50 hover:bg-blue-100'}`}
                        >
                            <div className="w-8 text-center mt-1">{getIconForType(notification.type)}</div>
                            <div className="flex-1 ml-2">
                                <p className="text-sm text-gray-700">{notification.message}</p>
                                <p className="text-xs text-gray-400 mt-1">{formatRelativeTime(notification.timestamp)}</p>
                            </div>
                            {!notification.read && <div className="w-2 h-2 bg-blue-500 rounded-full self-center ml-2"></div>}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default NotificationPanel;
