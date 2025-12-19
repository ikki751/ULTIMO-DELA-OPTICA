import React, { useState } from 'react';
import { Promotion } from '../../types';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Modal, { ConfirmModal } from '../ui/Modal';
import Input from '../ui/Input';
import { formatCurrency } from '../../utils/formatter';

interface PromotionsManagerProps {
    promotions: Promotion[];
    setPromotions: React.Dispatch<React.SetStateAction<Promotion[]>>;
    themeColor: string;
}

const emptyPromotion: Omit<Promotion, 'id'> = {
  name: '',
  type: 'ArmazonCristal',
  price: 0
};

const PromotionsManager: React.FC<PromotionsManagerProps> = ({ promotions, setPromotions, themeColor }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Partial<Promotion> | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [promoToDelete, setPromoToDelete] = useState<string | null>(null);

  const handleOpenModal = (promo: Promotion | null) => {
    setEditingPromo(promo ? { ...promo } : { ...emptyPromotion, id: `promo-${Date.now()}` });
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!editingPromo || !editingPromo.name || !editingPromo.price || editingPromo.price < 0) {
      alert("Nombre y precio válido son obligatorios.");
      return;
    }
    setPromotions(prev => {
      const exists = prev.some(p => p.id === editingPromo.id);
      if (exists) {
        return prev.map(p => p.id === editingPromo.id ? editingPromo as Promotion : p);
      }
      return [...prev, editingPromo as Promotion];
    });
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setPromoToDelete(id);
    setIsConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (promoToDelete) {
      setPromotions(prev => prev.filter(p => p.id !== promoToDelete));
      setPromoToDelete(null);
      setIsConfirmOpen(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const val = name === 'price' ? parseFloat(value) : value;
    setEditingPromo(prev => prev ? { ...prev, [name]: val } : null);
  };

  return (
    <>
      <Card title="Mantenedor de Promociones" actions={
        <Button onClick={() => handleOpenModal(null)} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nueva Promoción</Button>
      }>
        <div className="overflow-x-auto">
          <table className="w-full text-base text-left text-gray-600">
            <thead className="text-base text-gray-700 uppercase bg-gray-50">
              <tr>
                <th className="px-6 py-3">Nombre Promoción</th>
                <th className="px-6 py-3">Tipo</th>
                <th className="px-6 py-3 text-right">Valor</th>
                <th className="px-6 py-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {promotions.map(promo => (
                <tr key={promo.id} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-bold">{promo.name}</td>
                  <td className="px-6 py-4">{promo.type}</td>
                  <td className="px-6 py-4 text-right font-semibold">{formatCurrency(promo.price)}</td>
                  <td className="px-6 py-4">
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenModal(promo)} themeColor={themeColor} title="Editar"><i className="fa-solid fa-pencil"></i></Button>
                      <Button variant="danger-ghost" size="sm" onClick={() => handleDelete(promo.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      
      {editingPromo && (
        <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={promotions.some(p => p.id === editingPromo.id) ? 'Editar Promoción' : 'Nueva Promoción'}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave} themeColor={themeColor}>Guardar</Button>
            </div>
          }
        >
          <div className="space-y-4">
            <Input name="name" label="Nombre Promoción" value={editingPromo.name || ''} onChange={handleInputChange} />
            <div>
              <label className="block text-base font-medium text-gray-600 mb-1">Tipo de Promoción</label>
              <select name="type" value={editingPromo.type} onChange={handleInputChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                <option value="ArmazonCristal">Armazón + Cristales</option>
                <option value="SoloArmazon">Solo Armazónes</option>
                <option value="SoloCristal">Solo Cristales</option>
                <option value="ProductoGeneral">Productos Generales</option>
              </select>
            </div>
            <Input name="price" label="Valor Promoción" type="number" value={String(editingPromo.price || '0')} onChange={handleInputChange} />
          </div>
        </Modal>
      )}

      <ConfirmModal isOpen={isConfirmOpen} onClose={() => setIsConfirmOpen(false)} onConfirm={confirmDelete} title="Eliminar Promoción" message="¿Está seguro? Esta acción no se puede deshacer." />
    </>
  );
};

export default PromotionsManager;
