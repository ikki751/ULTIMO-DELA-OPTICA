import React, { useState, useMemo } from 'react';
import { Tenant, Branch, Announcement } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal, { ConfirmModal } from '../components/ui/Modal';

interface SoporteInquilinosProps {
    tenants: Tenant[];
    branches: Branch[];
    announcements: Announcement[];
    setAnnouncements: React.Dispatch<React.SetStateAction<Announcement[]>>;
    themeColor: string;
}

const SoporteInquilinos: React.FC<SoporteInquilinosProps> = ({ tenants, branches, announcements, setAnnouncements, themeColor }) => {
    // State for Announcements
    const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
    const [announcementToDelete, setAnnouncementToDelete] = useState<string | null>(null);
    const [announcementType, setAnnouncementType] = useState<'global' | 'specific'>('global');
    const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);

    const handleBranchSelectionChange = (branchId: string) => {
        setSelectedBranchIds(prev =>
            prev.includes(branchId) ? prev.filter(id => id !== branchId) : [...prev, branchId]
        );
    };

    const handleCreateAnnouncement = () => {
        if (!newAnnouncement.title.trim() || !newAnnouncement.content.trim()) {
            alert('El título y el contenido del anuncio son obligatorios.');
            return;
        }
         if (announcementType === 'specific' && selectedBranchIds.length === 0) {
            alert('Por favor, seleccione al menos una sucursal de destino.');
            return;
        }
        const announcement: Announcement = {
            id: `ann-${Date.now()}`,
            createdAt: new Date().toISOString(),
            ...newAnnouncement,
            branchIds: announcementType === 'specific' ? selectedBranchIds : undefined,
        };
        setAnnouncements(prev => [announcement, ...prev]);
        setNewAnnouncement({ title: '', content: '' });
        setAnnouncementType('global');
        setSelectedBranchIds([]);
        alert('¡Anuncio publicado con éxito!');
    };

    const confirmDeleteAnnouncement = () => {
        if(announcementToDelete) {
            setAnnouncements(prev => prev.filter(a => a.id !== announcementToDelete));
            setAnnouncementToDelete(null);
        }
    };
    
    const sortedAnnouncements = useMemo(() => {
        return [...announcements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }, [announcements]);

    return (
        <div className="space-y-6">
            <h1 className="text-3xl font-bold text-gray-800">Centro de Anuncios y Comunicados</h1>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
                <Card title="Crear Anuncio">
                    <div className="space-y-4">
                        <Input label="Título del Anuncio" value={newAnnouncement.title} onChange={e => setNewAnnouncement(p => ({...p, title: e.target.value}))} />
                        <textarea
                            value={newAnnouncement.content}
                            onChange={e => setNewAnnouncement(p => ({...p, content: e.target.value}))}
                            rows={4}
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3"
                            placeholder="Escriba aquí el contenido del anuncio..."
                        ></textarea>
                        <div>
                            <label className="block text-base font-medium text-gray-600 mb-2">Dirigido a:</label>
                            <div className="flex items-center space-x-4 p-2 bg-gray-100 rounded-lg">
                                <label className="flex items-center space-x-2 cursor-pointer">
                                    <input type="radio" name="announcementType" value="global" checked={announcementType === 'global'} onChange={() => setAnnouncementType('global')} className="h-4 w-4" style={{accentColor: themeColor}}/>
                                    <span>Todos (Global)</span>
                                </label>
                                <label className="flex items-center space-x-2 cursor-pointer">
                                    <input type="radio" name="announcementType" value="specific" checked={announcementType === 'specific'} onChange={() => setAnnouncementType('specific')} className="h-4 w-4" style={{accentColor: themeColor}}/>
                                    <span>Sucursales Específicas</span>
                                </label>
                            </div>
                        </div>

                        {announcementType === 'specific' && (
                            <div className="p-3 border rounded-lg bg-gray-50 max-h-40 overflow-y-auto animate-fade-in">
                                <h4 className="font-semibold text-gray-700 mb-2">Seleccionar Sucursales</h4>
                                <div className="space-y-3">
                                    {tenants.map(tenant => (
                                        <div key={tenant.id}>
                                            <p className="font-bold text-sm text-gray-600">{tenant.name}</p>
                                            <div className="pl-4 space-y-1 mt-1">
                                                {branches.filter(b => b.tenantId === tenant.id).map(branch => (
                                                    <label key={branch.id} className="flex items-center space-x-2 text-sm">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedBranchIds.includes(branch.id)}
                                                            onChange={() => handleBranchSelectionChange(branch.id)}
                                                            className="h-4 w-4 rounded border-gray-300"
                                                            style={{ accentColor: themeColor }}
                                                        />
                                                        <span>{branch.name}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        <Button onClick={handleCreateAnnouncement} themeColor={themeColor} className="w-full">Publicar Anuncio</Button>
                    </div>
                </Card>
                <Card title="Anuncios Publicados">
                    <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                        {sortedAnnouncements.length > 0 ? (
                            sortedAnnouncements.map(ann => (
                            <div key={ann.id} className="p-3 bg-gray-50 rounded-lg border">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="font-bold">{ann.title}</p>
                                        <p className="text-sm text-gray-500">{new Date(ann.createdAt).toLocaleString('es-CL')}</p>
                                    </div>
                                    <Button variant="danger-ghost" size="sm" onClick={() => setAnnouncementToDelete(ann.id)}><i className="fa-solid fa-trash"></i></Button>
                                </div>
                                <p className="text-sm mt-2">{ann.content}</p>
                                <div className="mt-3 pt-2 border-t border-gray-200">
                                    <span className="font-semibold text-xs text-gray-500 uppercase">Dirigido a</span>
                                    {(!ann.branchIds || ann.branchIds.length === 0) ? (
                                        <div className="mt-1">
                                            <span className="text-sm font-bold bg-blue-100 text-blue-800 px-2 py-1 rounded-full">GLOBAL</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-wrap gap-1 mt-1">
                                            {ann.branchIds.map(id => {
                                                const branch = branches.find(b => b.id === id);
                                                return <span key={id} className="text-xs bg-gray-200 text-gray-800 px-2 py-1 rounded-full">{branch?.name || id}</span>
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))
                        ) : (
                            <p className="text-center text-gray-500 py-4">No hay anuncios publicados.</p>
                        )}
                    </div>
                </Card>
            </div>
            
             <ConfirmModal
                isOpen={!!announcementToDelete}
                onClose={() => setAnnouncementToDelete(null)}
                onConfirm={confirmDeleteAnnouncement}
                title="Eliminar Anuncio"
                message="¿Está seguro de que desea eliminar este anuncio? Dejará de ser visible para los usuarios."
            />
        </div>
    );
};

export default SoporteInquilinos;
