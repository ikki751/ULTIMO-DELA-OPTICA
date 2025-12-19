
import React, { useState, useMemo } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { Customer, ReportData } from '../../types';

interface SendReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    reportData: ReportData;
    customers: Customer[];
}

const SendReportModal: React.FC<SendReportModalProps> = ({ isOpen, onClose, reportData, customers }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

    const filteredCustomers = useMemo(() => {
        if (!searchTerm) return [];
        return customers.filter(c =>
            c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            c.rut.includes(searchTerm)
        ).slice(0, 5);
    }, [searchTerm, customers]);

    const handleSelectCustomer = (customer: Customer) => {
        setSelectedCustomer(customer);
        setSearchTerm(customer.name);
    };

    const handleSendWhatsApp = () => {
        if (!selectedCustomer?.phone) return;
        const message = encodeURIComponent(
            `Hola ${selectedCustomer.name},\n\nTe haremos llegar tu informe "${reportData.title}" para el período del ${new Date(reportData.startDate).toLocaleDateString('es-CL')} al ${new Date(reportData.endDate).toLocaleDateString('es-CL')}.\n\nSaludos,\nBono Ópticas`
        );
        let phone = selectedCustomer.phone.replace(/[^0-9]/g, '');
        if (phone.length === 9) {
            phone = `56${phone}`;
        }
        window.open(`https://wa.me/${phone}?text=${message}`, '_blank');
    };

    const handleSendEmail = () => {
        if (!selectedCustomer?.email) return;
        const subject = encodeURIComponent(`Tu Informe de Bono Ópticas: ${reportData.title}`);
        const body = encodeURIComponent(
            `Hola ${selectedCustomer.name},\n\nTe haremos llegar tu informe "${reportData.title}" para el período del ${new Date(reportData.startDate).toLocaleDateString('es-CL')} al ${new Date(reportData.endDate).toLocaleDateString('es-CL')}.\n\n(No olvides adjuntar el PDF que descargaste).\n\nSaludos cordiales,\nEl equipo de Bono Ópticas`
        );
        window.location.href = `mailto:${selectedCustomer.email}?subject=${subject}&body=${body}`;
    };

    const handleClose = () => {
        setSelectedCustomer(null);
        setSearchTerm('');
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={`Enviar Notificación: ${reportData.title}`}>
            <div className="space-y-4">
                <div className="p-3 bg-yellow-100 border-l-4 border-yellow-400 text-yellow-800 rounded-r-lg">
                    <div className="flex">
                        <div className="py-1"><i className="fa-solid fa-triangle-exclamation mr-3"></i></div>
                        <div>
                            <p className="font-bold">¡Atención!</p>
                            <p className="text-sm">Recuerde adjuntar manualmente el archivo PDF que acaba de descargar antes de enviar el mensaje.</p>
                        </div>
                    </div>
                </div>

                <div className="relative">
                    <Input
                        label="Buscar Cliente para Notificar"
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            if (selectedCustomer) setSelectedCustomer(null);
                        }}
                        placeholder="Escriba nombre o RUT del cliente..."
                    />
                    {searchTerm && filteredCustomers.length > 0 && !selectedCustomer && (
                        <ul className="absolute z-20 w-full bg-white border border-gray-300 rounded-md mt-1 shadow-lg max-h-40 overflow-auto">
                            {filteredCustomers.map(c => (
                                <li key={c.id} onClick={() => handleSelectCustomer(c)} className="p-2 hover:bg-blue-50 cursor-pointer">
                                    <p className="font-semibold">{c.name}</p>
                                    <p className="text-sm text-gray-500">{c.rut}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {selectedCustomer && (
                    <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 animate-fade-in">
                        <h4 className="font-bold text-gray-800">{selectedCustomer.name}</h4>
                        <p className="text-sm text-gray-600">
                            <i className="fa-solid fa-envelope mr-2 text-gray-400"></i>{selectedCustomer.email || 'No disponible'}
                        </p>
                        <p className="text-sm text-gray-600">
                            <i className="fa-solid fa-phone mr-2 text-gray-400"></i>{selectedCustomer.phone || 'No disponible'}
                        </p>

                        <div className="mt-4 flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
                            <Button onClick={handleSendWhatsApp} disabled={!selectedCustomer.phone} className="bg-green-500 hover:bg-green-600 focus:ring-green-400 text-white flex-1">
                                <i className="fab fa-whatsapp mr-2"></i> Notificar por WhatsApp
                            </Button>
                            <Button onClick={handleSendEmail} disabled={!selectedCustomer.email} className="flex-1">
                                <i className="fa-solid fa-paper-plane mr-2"></i> Notificar por Email
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
};

export default SendReportModal;
