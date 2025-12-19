
import React from 'react';
import Button from './Button';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  icon?: React.ReactNode;
  iconBgClass?: string;
  maxWidth?: string;
}

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, footer, icon, iconBgClass = 'bg-blue-100', maxWidth = 'sm:max-w-2xl' }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-75 flex justify-center items-center z-50 transition-opacity" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className={`bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 ${maxWidth} sm:w-full mx-4`}>
        <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
          <div className="sm:flex sm:items-start">
            <div className={`mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full ${iconBgClass} sm:mx-0 sm:h-10 sm:w-10`}>
              {icon || <i className="fa-solid fa-lightbulb text-blue-600"></i>}
            </div>
            <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
              <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                {title}
              </h3>
              <div className="mt-4">
                {children}
              </div>
            </div>
          </div>
        </div>
        <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
          {footer ? (
            footer
          ) : (
            <Button
              variant="secondary"
              onClick={onClose}
            >
              Cerrar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};


interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message?: string;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = 'Confirmar Eliminación', 
  message = '¿Está seguro de que desea eliminar este registro? Esta acción no se puede deshacer.' 
}) => {
  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      icon={<i className="fa-solid fa-triangle-exclamation text-red-600 text-xl"></i>}
      iconBgClass="bg-red-100"
      footer={
        <div className="flex justify-end gap-2 w-full">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={handleConfirm}>
            Eliminar
          </Button>
        </div>
      }
    >
      <p className="text-base text-gray-600">{message}</p>
    </Modal>
  );
};


export default Modal;
