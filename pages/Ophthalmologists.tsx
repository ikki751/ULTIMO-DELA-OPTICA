
import React, { useState } from 'react';
import { Ophthalmologist, Branch, User } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { validateRUT, formatRUT } from '../utils/formatter';

const emptyOphthalmologist: Omit<Ophthalmologist, 'id'> = {
  name: '',
  rut: '',
  specialty: 'Oftalmólogo',
  phone: '',
  insurance: '',
  medicalCenter: '',
  observations: '',
  hasAgenda: false,
};

interface OphthalmologistsProps {
  ophthalmologists: Ophthalmologist[];
  setOphthalmologists: React.Dispatch<React.SetStateAction<Ophthalmologist[]>>;
  themeColor: string;
  branches: Branch[];
  // New props for user creation
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  tenantId?: string;
}

const Ophthalmologists: React.FC<OphthalmologistsProps> = ({ ophthalmologists, setOphthalmologists, themeColor, branches, users, setUsers, tenantId }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOphthalmologist, setEditingOphthalmologist] = useState<Partial<Ophthalmologist> | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [opToDelete, setOpToDelete] = useState<string | null>(null);
  const [specialtyOptions, setSpecialtyOptions] = useState(['T.M.O.', 'Oftalmólogo', 'Contactólogo']);
  const [formErrors, setFormErrors] = useState<{ rut?: string }>({});


  const handleOpenModal = (ophthalmologist: Ophthalmologist | null) => {
    setEditingOphthalmologist(ophthalmologist ? { ...ophthalmologist } : { ...emptyOphthalmologist, id: `op-${Date.now()}` });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleSaveOphthalmologist = () => {
    if (!editingOphthalmologist || !editingOphthalmologist.name || !editingOphthalmologist.rut) {
      alert("Nombre y RUT son obligatorios.");
      return;
    }
    if (!validateRUT(editingOphthalmologist.rut)) {
      setFormErrors({ rut: 'RUT inválido. Por favor, corríjalo.' });
      return;
    }

    // Logic for User Creation
    if (editingOphthalmologist.hasAgenda) {
        // Clean RUT to use as username
        const cleanRut = editingOphthalmologist.rut.replace(/\./g, '').replace(/-/g, '');
        
        // Check if user already exists
        const userExists = users.some(u => u.username === cleanRut);
        
        if (!userExists) {
            // Find branch ID based on selected Medical Center name
            const branch = branches.find(b => b.name === editingOphthalmologist.medicalCenter);
            const branchId = branch ? branch.id : (branches.length > 0 ? branches[0].id : '');

            const newUser: User = {
                id: Date.now(),
                name: editingOphthalmologist.name,
                username: cleanRut,
                password: '1234', // Default password per requirement
                role: 'Especialista',
                status: 'Activo',
                accessibleBranchIds: branchId ? [branchId] : [],
                tenantId: tenantId || 'tenant-1' // Default or passed tenant
            };
            
            setUsers(prev => [...prev, newUser]);
            alert(`Se ha creado un usuario automático para ${editingOphthalmologist.name}.\nUsuario: ${cleanRut}\nClave: 1234\nRol: Especialista`);
        }
    }

    setOphthalmologists(prev => {
      const exists = prev.some(s => s.id === editingOphthalmologist.id);
      if (exists) {
        return prev.map(s => s.id === editingOphthalmologist.id ? editingOphthalmologist as Ophthalmologist : s);
      }
      return [...prev, editingOphthalmologist as Ophthalmologist];
    });
    setIsModalOpen(false);
  };

  const handleDeleteOphthalmologist = (id: string) => {
    setOpToDelete(id);
    setIsConfirmModalOpen(true);
  };

  const confirmDeleteOphthalmologist = () => {
    if (opToDelete) {
      setOphthalmologists(prev => prev.filter(s => s.id !== opToDelete));
      setIsConfirmModalOpen(false);
      setOpToDelete(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const target = e.target;
    const value = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value;
    const name = target.name;
    
    if (name === 'rut') {
        setFormErrors(prev => ({...prev, rut: undefined }));
    }

    if (name === "specialty" && value === "add_new") {
        const newSpecialty = prompt("Ingrese el nombre de la nueva especialidad:");
        if (newSpecialty && !specialtyOptions.includes(newSpecialty)) {
            const updatedOptions = [...specialtyOptions, newSpecialty];
            setSpecialtyOptions(updatedOptions);
            setEditingOphthalmologist(prev => prev ? { ...prev, specialty: newSpecialty } : null);
        } else {
            // If user cancels or enters nothing, reset the select to its previous state
            target.value = editingOphthalmologist?.specialty || '';
        }
        return;
    }

    setEditingOphthalmologist(prev => prev ? { ...prev, [name]: value } : null);
  };

  const handleRutBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    if (name === 'rut' && value) {
        const formatted = formatRUT(value);
        const isValid = validateRUT(formatted);
        setEditingOphthalmologist(prev => prev ? { ...prev, rut: formatted } : null);
        setFormErrors(prev => ({...prev, rut: isValid ? undefined : 'RUT inválido.'}));
    }
  };

  const modalTitle = editingOphthalmologist && ophthalmologists.some(s => s.id === editingOphthalmologist.id) ? 'Editar Especialista' : 'Añadir Especialista';

  return (
    <>
      <Card title="Gestión de Especialistas" actions={<Button onClick={() => handleOpenModal(null)} themeColor={themeColor}><i className="fa-solid fa-user-plus mr-2"></i>Nuevo Especialista</Button>}>
        <div className="overflow-x-auto">
          <table className="w-full text-base text-left text-gray-600">
            <thead className="text-base text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">Nombre</th>
                <th scope="col" className="px-6 py-3">RUT</th>
                <th scope="col" className="px-6 py-3">Especialidad</th>
                <th scope="col" className="px-6 py-3">Teléfono</th>
                <th scope="col" className="px-6 py-3">Centro Médico</th>
                <th scope="col" className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ophthalmologists.map(op => (
                <tr key={op.id} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium">{op.name}</td>
                  <td className="px-6 py-4">{op.rut}</td>
                  <td className="px-6 py-4">{op.specialty}</td>
                  <td className="px-6 py-4">{op.phone}</td>
                  <td className="px-6 py-4">{op.medicalCenter}</td>
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(op)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                      <Button variant="danger-ghost" size="sm" onClick={() => handleDeleteOphthalmologist(op.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                    </div>
                  </td>
                </tr>
              ))}
               {ophthalmologists.length === 0 && (
                  <tr>
                      <td colSpan={6} className="text-center py-10 text-gray-500">No hay especialistas registrados.</td>
                  </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      {editingOphthalmologist && (
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          title={modalTitle}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button onClick={handleSaveOphthalmologist} themeColor={themeColor}>Guardar Especialista</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input name="name" label="Nombre" value={editingOphthalmologist.name || ''} onChange={handleInputChange} placeholder="Ej: Dr. Juan Pérez"/>
                <Input name="rut" label="RUT" value={editingOphthalmologist.rut || ''} onChange={handleInputChange} onBlur={handleRutBlur} error={formErrors.rut} placeholder="Ej: 12.345.678-9"/>
                <div>
                    <label className="block text-base font-medium text-gray-600 mb-1">Especialidad</label>
                    <select 
                        name="specialty" 
                        value={editingOphthalmologist.specialty || ''} 
                        onChange={handleInputChange} 
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                        style={{
                            backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                            backgroundPosition: 'right 0.75rem center',
                            backgroundSize: '1.25em 1.25em',
                            backgroundRepeat: 'no-repeat',
                        }}
                    >
                        <option value="">Seleccione...</option>
                        {specialtyOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        <option value="add_new" style={{ color: themeColor, fontWeight: 'bold' }}>+ Añadir otra</option>
                    </select>
                </div>
                <Input name="phone" label="Teléfono" value={editingOphthalmologist.phone || ''} onChange={handleInputChange} placeholder="+56912345678" />
                <Input name="insurance" label="Previsión" value={editingOphthalmologist.insurance || ''} onChange={handleInputChange} placeholder="Fonasa, Consalud, etc." />
                
                {editingOphthalmologist.hasAgenda ? (
                    <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Centro Médico (Sucursal)</label>
                        <select 
                            name="medicalCenter" 
                            value={editingOphthalmologist.medicalCenter || ''} 
                            onChange={handleInputChange} 
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                            style={{
                                backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                backgroundPosition: 'right 0.75rem center',
                                backgroundSize: '1.25em 1.25em',
                                backgroundRepeat: 'no-repeat',
                            }}
                        >
                            <option value="">Seleccione Sucursal...</option>
                            {branches.map(branch => (
                                <option key={branch.id} value={branch.name}>{branch.name}</option>
                            ))}
                        </select>
                    </div>
                ) : (
                    <Input name="medicalCenter" label="Centro Médico" value={editingOphthalmologist.medicalCenter || ''} onChange={handleInputChange} placeholder="Clínica Central" />
                )}
            </div>
            <div>
                <label className="block text-base font-medium text-gray-600 mb-1">Observaciones</label>
                <textarea 
                    name="observations" 
                    value={editingOphthalmologist.observations || ''} 
                    onChange={handleInputChange}
                    rows={3}
                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3"
                    placeholder="Especialista en retina, etc."
                />
            </div>
            <div className="flex items-center space-x-3 pt-2">
                <input
                    id="hasAgenda"
                    name="hasAgenda"
                    type="checkbox"
                    checked={!!editingOphthalmologist.hasAgenda}
                    onChange={handleInputChange}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    style={{ accentColor: themeColor }}
                />
                <label htmlFor="hasAgenda" className="font-medium text-gray-700">
                    Añadir a la lista de agendas disponibles
                </label>
            </div>
            {editingOphthalmologist.hasAgenda && (
                <div className="p-3 bg-blue-50 text-blue-700 rounded text-sm">
                    <i className="fa-solid fa-info-circle mr-2"></i>
                    Al guardar, se creará automáticamente un usuario de sistema con el RUT (sin puntos ni guión) y clave 1234 con Rol Especialista.
                </div>
            )}
          </div>
        </Modal>
      )}
      <ConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={confirmDeleteOphthalmologist}
        title="Eliminar Especialista"
        message="¿Está seguro de que desea eliminar este especialista? Esta acción no se puede deshacer."
      />
    </>
  );
};

export default Ophthalmologists;