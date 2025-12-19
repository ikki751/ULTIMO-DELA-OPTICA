import React, { useState } from 'react';
import { Tenant } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import Input from '../components/ui/Input';

const emptyTenant: Omit<Tenant, 'id' | 'createdAt'> = {
  name: '',
  status: 'Activo'
};

interface TenantsProps {
  tenants: Tenant[];
  setTenants: React.Dispatch<React.SetStateAction<Tenant[]>>;
  themeColor: string;
}

const Tenants: React.FC<TenantsProps> = ({ tenants, setTenants, themeColor }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Partial<Tenant> | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [tenantToDelete, setTenantToDelete] = useState<string | null>(null);

  const handleOpenModal = (tenant: Tenant | null) => {
    setEditingTenant(tenant ? { ...tenant } : { ...emptyTenant, id: `tenant-${Date.now()}` });
    setIsModalOpen(true);
  };

  const handleSaveTenant = () => {
    if (!editingTenant || !editingTenant.name) {
      alert("El nombre del inquilino es obligatorio.");
      return;
    }
    setTenants(prev => {
      const exists = prev.some(t => t.id === editingTenant.id);
      if (exists) {
        return prev.map(t => t.id === editingTenant.id ? editingTenant as Tenant : t);
      }
      return [...prev, { ...editingTenant, createdAt: new Date().toISOString().split('T')[0] } as Tenant];
    });
    setIsModalOpen(false);
  };

  const handleDeleteTenant = (id: string) => {
    setTenantToDelete(id);
    setIsConfirmModalOpen(true);
  };
  
  const confirmDeleteTenant = () => {
    if (tenantToDelete) {
        setTenants(prev => prev.filter(t => t.id !== tenantToDelete));
        setIsConfirmModalOpen(false);
        setTenantToDelete(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setEditingTenant(prev => prev ? { ...prev, [name]: value } : null);
  };

  const modalTitle = editingTenant && tenants.some(t => t.id === editingTenant.id) ? 'Editar Inquilino' : 'Añadir Nuevo Inquilino';

  return (
    <>
      <Card title="Gestión de Inquilinos (Empresas)" actions={<Button onClick={() => handleOpenModal(null)} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nuevo Inquilino</Button>}>
        <div className="overflow-x-auto">
          <table className="w-full text-base text-left text-gray-600">
            <thead className="text-base text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">Nombre del Inquilino</th>
                <th scope="col" className="px-6 py-3">Fecha de Creación</th>
                <th scope="col" className="px-6 py-3">Estado</th>
                <th scope="col" className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map(tenant => (
                <tr key={tenant.id} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium">{tenant.name}</td>
                  <td className="px-6 py-4">{tenant.createdAt}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-sm font-semibold ${tenant.status === 'Activo' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                        {tenant.status}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(tenant)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                      <Button variant="danger-ghost" size="sm" onClick={() => handleDeleteTenant(tenant.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editingTenant && (
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          title={modalTitle}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button onClick={handleSaveTenant} themeColor={themeColor}>Guardar Inquilino</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Input name="name" label="Nombre del Inquilino" value={editingTenant.name || ''} onChange={handleInputChange} />
            <div>
                <label className="block text-base font-medium text-gray-600 mb-1">Estado</label>
                <select 
                    name="status" 
                    value={editingTenant.status} 
                    onChange={handleInputChange}
                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3"
                >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                </select>
            </div>
          </div>
        </Modal>
      )}
      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={confirmDeleteTenant}
        title="Eliminar Inquilino"
        message="¿Está seguro de que desea eliminar este inquilino? Todos sus datos (usuarios, ventas, clientes) serán inaccesibles. Esta acción es crítica y no se puede deshacer."
      />
    </>
  );
};

export default Tenants;
