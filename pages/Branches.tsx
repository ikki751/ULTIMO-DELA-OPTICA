
import React, { useState } from 'react';
import { Branch } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import Input from '../components/ui/Input';

const emptyBranch: Omit<Branch, 'id' | 'tenantId'> = {
  name: '',
  address: '',
  phone: ''
};

interface BranchesProps {
  branches: Branch[];
  setBranches: React.Dispatch<React.SetStateAction<Branch[]>>;
  themeColor: string;
  tenantId?: string;
}

const Branches: React.FC<BranchesProps> = ({ branches, setBranches, themeColor, tenantId }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<string | null>(null);

  const handleOpenModal = (branch: Branch | null) => {
    setEditingBranch(branch ? { ...branch } : { ...emptyBranch, id: `branch-${Date.now()}` });
    setIsModalOpen(true);
  };

  const handleSaveBranch = () => {
    if (!editingBranch || !editingBranch.name) {
      alert("El nombre de la sucursal es obligatorio.");
      return;
    }
    setBranches(prev => {
      const exists = prev.some(s => s.id === editingBranch.id);
      if (exists) {
        return prev.map(s => s.id === editingBranch.id ? editingBranch as Branch : s);
      }
      return [...prev, { ...editingBranch, tenantId: tenantId || 'default-tenant' } as Branch];
    });
    setIsModalOpen(false);
  };

  const handleDeleteBranch = (id: string) => {
    if (branches.length <= 1) {
        alert("No se puede eliminar la única sucursal existente.");
        return;
    }
    setBranchToDelete(id);
    setIsConfirmModalOpen(true);
  };
  
  const confirmDeleteBranch = () => {
    if (branchToDelete) {
        setBranches(prev => prev.filter(s => s.id !== branchToDelete));
        setIsConfirmModalOpen(false);
        setBranchToDelete(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditingBranch(prev => prev ? { ...prev, [name]: value } : null);
  };

  const modalTitle = editingBranch && branches.some(s => s.id === editingBranch.id) ? 'Editar Sucursal' : 'Añadir Sucursal';

  return (
    <>
      <Card title="Gestión de Sucursales" actions={<Button onClick={() => handleOpenModal(null)} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nueva Sucursal</Button>}>
        <div className="overflow-x-auto">
          <table className="w-full text-base text-left text-gray-600">
            <thead className="text-base text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">Nombre Sucursal</th>
                <th scope="col" className="px-6 py-3">Dirección</th>
                <th scope="col" className="px-6 py-3">Teléfono</th>
                <th scope="col" className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {branches.map(branch => (
                <tr key={branch.id} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium">{branch.name}</td>
                  <td className="px-6 py-4">{branch.address}</td>
                  <td className="px-6 py-4">{branch.phone}</td>
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(branch)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                      <Button variant="danger-ghost" size="sm" onClick={() => handleDeleteBranch(branch.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editingBranch && (
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          title={modalTitle}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button onClick={handleSaveBranch} themeColor={themeColor}>Guardar Sucursal</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Input name="name" label="Nombre de la Sucursal" value={editingBranch.name || ''} onChange={handleInputChange} />
            <Input name="address" label="Dirección" value={editingBranch.address || ''} onChange={handleInputChange} />
            <Input name="phone" label="Teléfono" type="tel" value={editingBranch.phone || ''} onChange={handleInputChange} />
          </div>
        </Modal>
      )}
      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={confirmDeleteBranch}
        title="Eliminar Sucursal"
        message="¿Está seguro de que desea eliminar esta sucursal? Esta acción es permanente y no podrá ser revertida."
      />
    </>
  );
};

export default Branches;
