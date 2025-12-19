
import React, { useState, useMemo } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { Prescription, Ophthalmologist, Branch } from '../types';
import { generatePrescriptionPdf } from '../utils/pdfGenerator';
import { ConfirmModal } from '../components/ui/Modal';

interface PrescriptionsProps {
  prescriptions: Prescription[];
  setPrescriptions: React.Dispatch<React.SetStateAction<Prescription[]>>;
  onNavigate: (page: string, data?: any) => void;
  themeColor: string;
  logoUrl: string | null;
  ophthalmologists: Ophthalmologist[];
  currentBranch: Branch | undefined;
}

const Prescriptions: React.FC<PrescriptionsProps> = ({ prescriptions, setPrescriptions, onNavigate, themeColor, logoUrl, ophthalmologists, currentBranch }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [rxToDelete, setRxToDelete] = useState<string | null>(null);


    const handleDelete = (id: string) => {
        setRxToDelete(id);
        setIsConfirmModalOpen(true);
    };

    const confirmDelete = () => {
        if (rxToDelete) {
            setPrescriptions(prev => prev.filter(p => p.id !== rxToDelete));
            setIsConfirmModalOpen(false);
            setRxToDelete(null);
        }
    };
    
    const handleReuseInPOS = (rx: Prescription) => {
        onNavigate('Punto de Venta', rx);
    };

    const handleNew = () => {
        onNavigate('Punto de Venta');
    };

    const handleDownloadPdf = async (rx: Prescription) => {
        try {
            await generatePrescriptionPdf(rx, logoUrl, currentBranch);
        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("Hubo un error al generar el PDF. Por favor, intente de nuevo.");
        }
    };

    const filteredPrescriptions = useMemo(() => {
        if (!searchTerm) return prescriptions;
        return prescriptions.filter(p => 
            p.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.patientRUT.includes(searchTerm)
        );
    }, [prescriptions, searchTerm]);

    return (
        <>
            <Card title="Gestión de Recetas" actions={<Button onClick={handleNew} themeColor={themeColor}><i className="fa-solid fa-plus mr-2"></i>Nueva Receta</Button>}>
                <div className="mb-4">
                    <Input label="Buscar por Nombre o RUT del Paciente" placeholder="Ingrese nombre o RUT..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">RUT</th>
                                <th scope="col" className="px-6 py-3">Nombre Paciente</th>
                                <th scope="col" className="px-6 py-3">Fecha y Hora</th>
                                <th scope="col" className="px-6 py-3">Oftalmólogo</th>
                                <th scope="col" className="px-6 py-3">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredPrescriptions.map((rx) => (
                                <tr key={rx.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">{rx.patientRUT}</td>
                                    <td className="px-6 py-4">{rx.patientName}</td>
                                    <td className="px-6 py-4">{`${rx.date} ${rx.time || ''}`}</td>
                                    <td className="px-6 py-4">{rx.ophthalmologistName}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex space-x-2">
                                            <Button variant="ghost" size="sm" onClick={() => handleDownloadPdf(rx)} themeColor={themeColor} title="Descargar PDF"><i className="fa-solid fa-file-pdf"></i></Button>
                                            <Button variant="ghost" size="sm" onClick={() => handleReuseInPOS(rx)} themeColor={themeColor} title="Reutilizar para Venta"><i className="fa-solid fa-cash-register"></i></Button>
                                            <Button variant="danger-ghost" size="sm" onClick={() => handleDelete(rx.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredPrescriptions.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-center py-10 text-gray-500">No se encontraron recetas.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
            <ConfirmModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                onConfirm={confirmDelete}
                title="Eliminar Receta"
                message="¿Está seguro de que desea eliminar esta receta? Esta acción es permanente y no podrá recuperarse."
            />
        </>
    );
};

export default Prescriptions;
