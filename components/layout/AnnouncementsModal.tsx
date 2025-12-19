import React from 'react';
import { Announcement } from '../../types';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

interface AnnouncementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  announcements: Announcement[];
  themeColor: string;
}

const AnnouncementsModal: React.FC<AnnouncementsModalProps> = ({ isOpen, onClose, announcements, themeColor }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Anuncios y Novedades"
      icon={<i className="fa-solid fa-bullhorn text-blue-600"></i>}
      footer={
        <Button variant="primary" onClick={onClose} themeColor={themeColor}>
          Entendido
        </Button>
      }
    >
      <div className="space-y-4 max-h-96 overflow-y-auto pr-4">
        {announcements.length > 0 ? (
          announcements.map(ann => (
            <div key={ann.id} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
              <h4 className="font-bold text-lg text-gray-800">{ann.title}</h4>
              <p className="text-xs text-gray-500 mb-2">
                Publicado el: {new Date(ann.createdAt).toLocaleString('es-CL')}
              </p>
              <p className="text-base text-gray-700 whitespace-pre-wrap">{ann.content}</p>
            </div>
          ))
        ) : (
          <p className="text-center text-gray-500 py-8">No hay anuncios recientes.</p>
        )}
      </div>
    </Modal>
  );
};

export default AnnouncementsModal;