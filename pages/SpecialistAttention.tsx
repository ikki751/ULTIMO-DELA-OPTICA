
import React, { useState, useMemo, useEffect } from 'react';
import Agenda from './Agenda';
import { Appointment, Customer, Branch, Ophthalmologist, User, Prescription } from '../types';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import { formatRUT, formatChileanMobile, formatDateToString, parseDateString, getAge } from '../utils/formatter';
import { jsPDF } from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import DatePickerInput from '../components/ui/DatePickerInput';
import StepperInput from '../components/ui/StepperInput';
import { DEFAULTS } from '../utils/opticalCalculations';
import NewCustomerModal from '../components/modals/NewCustomerModal';
import { generatePrescriptionPdf } from '../utils/pdfGenerator';

interface SpecialistAttentionProps {
    appointments: Appointment[];
    onAddAppointment: (appointment: Omit<Appointment, 'id' | 'branchId' | 'tenantId'>) => void;
    onUpdateAppointment: (appointment: Appointment) => void;
    onDeleteAppointment: (id: string) => void;
    customers: Customer[];
    setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
    branch: Branch | undefined;
    ophthalmologists: Ophthalmologist[];
    setOphthalmologists: React.Dispatch<React.SetStateAction<Ophthalmologist[]>>;
    themeColor: string;
    currentUser: User;
    onNavigate: (page: string, data?: any) => void;
    onAddPrescription: (rx: Prescription) => void;
    onDeletePrescription?: (id: string) => void;
    logoUrl: string | null;
    prescriptions: Prescription[];
}

// Constant for input styling in the modal
const prescriptionInputClass = "w-full bg-white border border-gray-300 text-gray-900 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm py-2 px-3";

// Helper function for PDF image loading
const loadImageAsBase64 = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return reject(new Error('Canvas context not available'));
        }

        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = (error) => {
            reject(new Error(`Failed to load image: ${error}`));
        };
        img.src = url;
    });
};

// Helper for rendering prism base selector
const BaseSelect = ({ value, onChange }: { value: string, onChange: (v: string) => void }) => (
    <select 
        value={value} 
        onChange={(e) => onChange(e.target.value)} 
        className="w-full bg-white border border-gray-300 text-gray-900 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 sm:text-sm py-2 px-1 text-center"
    >
        <option>Nasal</option>
        <option>Temporal</option>
        <option>Superior</option>
        <option>Inferior</option>
    </select>
);

// --- SUB-COMPONENTS ---

const DailyList: React.FC<{
    appointments: Appointment[];
    onStatusChange: (appt: Appointment, status: Appointment['status']) => void;
    onOpenAttention: (appt: Appointment) => void;
    customers: Customer[];
    themeColor: string;
}> = ({ appointments, onStatusChange, onOpenAttention, customers, themeColor }) => {
    const sorted = [...appointments].sort((a, b) => a.time.localeCompare(b.time));

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Atendido': return 'bg-green-100 text-green-800';
            case 'En Espera': return 'bg-yellow-100 text-yellow-800';
            case 'No presente': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    if (sorted.length === 0) {
        return (
            <div className="text-center py-10 bg-gray-50 rounded-lg border border-gray-200">
                <i className="fa-solid fa-calendar-day text-4xl text-gray-300 mb-3"></i>
                <p className="text-gray-500">No hay citas programadas para hoy.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {sorted.map(appt => {
                const customer = customers.find(c => c.id === appt.customerId);
                return (
                    <div key={appt.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
                        <div className="flex items-center gap-4 flex-1">
                            <div className="text-center min-w-[80px]">
                                <p className="text-2xl font-bold text-gray-800">{appt.time}</p>
                                <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${getStatusColor(appt.status)}`}>
                                    {appt.status}
                                </span>
                            </div>
                            <div className="border-l pl-4">
                                <h4 className="font-bold text-lg text-gray-900">{appt.patientName}</h4>
                                <p className="text-sm text-gray-500">
                                    {customer?.rut} {customer?.phone ? `• ${customer.phone}` : ''}
                                </p>
                                {appt.notes && <p className="text-xs text-gray-500 italic mt-1"><i className="fa-solid fa-note-sticky mr-1"></i>{appt.notes}</p>}
                            </div>
                        </div>
                        
                        <div className="flex gap-2">
                            {appt.status !== 'Atendido' && (
                                <Button 
                                    size="sm" 
                                    themeColor={themeColor} 
                                    onClick={() => onOpenAttention(appt)}
                                >
                                    <i className="fa-solid fa-check mr-2"></i>Atender
                                </Button>
                            )}
                            {appt.status === 'Programada' && (
                                 <Button 
                                    size="sm" 
                                    className="bg-yellow-500 text-white hover:bg-yellow-600"
                                    onClick={() => onStatusChange(appt, 'En Espera')}
                                >
                                    <i className="fa-solid fa-clock"></i>
                                </Button>
                            )}
                             {appt.status !== 'No presente' && appt.status !== 'Atendido' && (
                                 <Button 
                                    size="sm" 
                                    className="bg-red-100 text-red-600 hover:bg-red-200"
                                    onClick={() => onStatusChange(appt, 'No presente')}
                                    title="Marcar como No Presente"
                                >
                                    <i className="fa-solid fa-user-xmark"></i>
                                </Button>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

const SpecialistPatientList: React.FC<{
    customers: Customer[];
    setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
    specialistId: string;
    specialistName: string;
    themeColor: string;
    onViewHistory: (customer: Customer) => void;
    appointments: Appointment[];
    branchId: string;
    tenantId: string;
}> = ({ customers, setCustomers, specialistId, specialistName, themeColor, onViewHistory, appointments, branchId, tenantId }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [patientToShare, setPatientToShare] = useState<Customer | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState<Partial<Customer> | null>(null);
    const [customerToDelete, setCustomerToDelete] = useState<string | null>(null);

    const myPatients = useMemo(() => {
        return customers.filter(c => {
            const hasRx = c.prescriptions?.some(rx => rx.ophthalmologistId === specialistId);
            const hasAppt = appointments.some(a => 
                a.customerId === c.id && 
                (a.status === 'Atendido' || a.status === 'Completada') &&
                (a.ophthalmologistName === specialistName || a.ophthalmologistId === specialistId)
            );
            return hasRx || hasAppt;
        }).map(c => {
            const rxDates = c.prescriptions
                ?.filter(rx => rx.ophthalmologistId === specialistId)
                .map(rx => new Date(rx.date).getTime()) || [];
            
            const apptDates = appointments
                .filter(a => a.customerId === c.id && (a.ophthalmologistName === specialistName || a.ophthalmologistId === specialistId) && (a.status === 'Atendido' || a.status === 'Completada'))
                .map(a => new Date(a.date).getTime()) || [];

            const allDates = [...rxDates, ...apptDates];
            const lastDateTs = allDates.length > 0 ? Math.max(...allDates) : null;
            
            return {
                ...c,
                lastAttentionDate: lastDateTs ? new Date(lastDateTs).toISOString().split('T')[0] : 'N/A'
            };
        }).sort((a, b) => {
             if (b.lastAttentionDate === 'N/A') return -1;
             if (a.lastAttentionDate === 'N/A') return 1;
             return new Date(b.lastAttentionDate).getTime() - new Date(a.lastAttentionDate).getTime();
        });
    }, [customers, specialistId, specialistName, appointments]);

    const filteredPatients = useMemo(() => {
        if (!searchTerm) return myPatients;
        const lower = searchTerm.toLowerCase();
        return myPatients.filter(c => c.name.toLowerCase().includes(lower) || c.rut.includes(lower));
    }, [myPatients, searchTerm]);

    const handleEditClick = (customer: Customer) => {
        setEditingCustomer({ ...customer });
        setIsEditModalOpen(true);
    };

    const handleSaveEdit = () => {
        if (!editingCustomer || !editingCustomer.id) return;
        setCustomers(prev => prev.map(c => c.id === editingCustomer.id ? { ...c, ...editingCustomer } as Customer : c));
        setIsEditModalOpen(false);
        setEditingCustomer(null);
    };

    const handleCustomerCreated = (newCustomer: Customer) => {
        setCustomers(prev => [newCustomer, ...prev]);
        setIsNewCustomerModalOpen(false);
    };

    const confirmDelete = () => {
        if (customerToDelete) {
            setCustomers(prev => prev.filter(c => c.id !== customerToDelete));
            setCustomerToDelete(null);
        }
    };

    const handleShare = (method: 'whatsapp' | 'email') => {
        if (!patientToShare) return;
        const message = `Estimado/a ${patientToShare.name}, le compartimos sus datos de contacto registrados: Tel: ${patientToShare.phone}, Email: ${patientToShare.email}. Saludos, Dr. ${specialistName}.`;
        
        if (method === 'whatsapp' && patientToShare.phone) {
             const phone = patientToShare.phone.replace(/[^0-9]/g, '');
             window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
        } else if (method === 'email' && patientToShare.email) {
             window.location.href = `mailto:${patientToShare.email}?subject=Datos de Contacto&body=${encodeURIComponent(message)}`;
        }
        setPatientToShare(null);
    };

    return (
        <Card 
            title="Mis Pacientes Históricos"
            actions={
                <Button onClick={() => setIsNewCustomerModalOpen(true)} themeColor={themeColor}>
                    <i className="fa-solid fa-user-plus mr-2"></i>Nuevo Paciente
                </Button>
            }
        >
            <div className="mb-4">
                <Input 
                    label="Buscar Paciente" 
                    placeholder="Nombre o RUT..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)} 
                    icon={<i className="fa-solid fa-search"></i>}
                />
            </div>
            
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-600">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                        <tr>
                            <th className="px-4 py-3">RUT</th>
                            <th className="px-4 py-3">Nombre</th>
                            <th className="px-4 py-3">Teléfono</th>
                            <th className="px-4 py-3">Última Atención</th>
                            <th className="px-4 py-3 text-center">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredPatients.map(patient => (
                            <tr key={patient.id} className="bg-white border-b hover:bg-gray-50">
                                <td className="px-4 py-3 font-mono">{patient.rut}</td>
                                <td className="px-4 py-3 font-medium text-gray-900">{patient.name}</td>
                                <td className="px-4 py-3">{patient.phone || '-'}</td>
                                <td className="px-4 py-3">{patient.lastAttentionDate}</td>
                                <td className="px-4 py-3">
                                    <div className="flex justify-center gap-2">
                                        <Button variant="secondary" size="sm" onClick={() => onViewHistory(patient)} title="Fichas Históricas" className="bg-blue-50 text-blue-600 hover:bg-blue-100 border-blue-200">
                                            <i className="fa-solid fa-file-medical mr-1"></i> Fichas
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => setPatientToShare(patient)} title="Compartir">
                                            <i className="fa-solid fa-share-nodes"></i>
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => handleEditClick(patient)} title="Editar">
                                            <i className="fa-solid fa-pencil"></i>
                                        </Button>
                                        <Button variant="danger-ghost" size="sm" onClick={() => setCustomerToDelete(patient.id)} title="Borrar">
                                            <i className="fa-solid fa-trash"></i>
                                        </Button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {filteredPatients.length === 0 && (
                            <tr>
                                <td colSpan={5} className="text-center py-8 text-gray-500">No se encontraron pacientes atendidos por usted.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Modal isOpen={!!patientToShare} onClose={() => setPatientToShare(null)} title="Compartir Datos" footer={null}>
                <div className="flex flex-col gap-3">
                    <Button onClick={() => handleShare('whatsapp')} className="bg-green-500 hover:bg-green-600 text-white w-full justify-center">WhatsApp</Button>
                    <Button onClick={() => handleShare('email')} className="bg-blue-500 hover:bg-blue-600 text-white w-full justify-center">Email</Button>
                </div>
            </Modal>

            <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Editar Paciente" footer={
                <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setIsEditModalOpen(false)}>Cancelar</Button><Button onClick={handleSaveEdit} themeColor={themeColor}>Guardar</Button></div>
            }>
                {editingCustomer && (
                    <div className="space-y-4">
                        <Input label="Nombre" value={editingCustomer.name || ''} onChange={e => setEditingCustomer({...editingCustomer, name: e.target.value})} />
                        <Input label="RUT" value={editingCustomer.rut || ''} onChange={e => setEditingCustomer({...editingCustomer, rut: formatRUT(e.target.value)})} />
                        <Input label="Teléfono" value={editingCustomer.phone || ''} onChange={e => setEditingCustomer({...editingCustomer, phone: formatChileanMobile(e.target.value)})} />
                        <Input label="Email" value={editingCustomer.email || ''} onChange={e => setEditingCustomer({...editingCustomer, email: e.target.value})} />
                    </div>
                )}
            </Modal>

            <NewCustomerModal
                isOpen={isNewCustomerModalOpen}
                onClose={() => setIsNewCustomerModalOpen(false)}
                onCustomerCreated={handleCustomerCreated}
                customers={customers}
                themeColor={themeColor}
                branchId={branchId}
                tenantId={tenantId}
            />

            <ConfirmModal isOpen={!!customerToDelete} onClose={() => setCustomerToDelete(null)} onConfirm={confirmDelete} title="Borrar Paciente" message="¿Está seguro? Esta acción no se puede deshacer." />
        </Card>
    );
};

const SpecialistPrescriptionList: React.FC<{
    prescriptions: Prescription[];
    onNavigate: (page: string, data?: any) => void;
    themeColor: string;
    logoUrl: string | null;
    currentBranch: Branch | undefined;
    onDelete?: (id: string) => void;
}> = ({ prescriptions, onNavigate, themeColor, logoUrl, currentBranch, onDelete }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [rxToDelete, setRxToDelete] = useState<string | null>(null);

    const handleDelete = (id: string) => {
        setRxToDelete(id);
        setIsConfirmModalOpen(true);
    };

    const confirmDelete = () => {
        if (rxToDelete && onDelete) {
            onDelete(rxToDelete);
            setIsConfirmModalOpen(false);
            setRxToDelete(null);
        }
    };
    
    const handleReuseInPOS = (rx: Prescription) => {
        onNavigate('Punto de Venta', rx);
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
        const sorted = [...prescriptions].sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        if (!searchTerm) return sorted;
        return sorted.filter(p => 
            p.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.patientRUT.includes(searchTerm)
        );
    }, [prescriptions, searchTerm]);

    return (
        <>
            <Card title="Mis Recetas Emitidas">
                <div className="mb-4">
                    <Input label="Buscar por Nombre o RUT del Paciente" placeholder="Ingrese nombre o RUT..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Fecha</th>
                                <th scope="col" className="px-6 py-3">RUT</th>
                                <th scope="col" className="px-6 py-3">Nombre Paciente</th>
                                <th scope="col" className="px-6 py-3">Detalle (OD/OI)</th>
                                <th scope="col" className="px-6 py-3">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredPrescriptions.map((rx) => (
                                <tr key={rx.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">{rx.date}</td>
                                    <td className="px-6 py-4 font-mono text-sm">{rx.patientRUT}</td>
                                    <td className="px-6 py-4 font-medium text-gray-900">{rx.patientName}</td>
                                    <td className="px-6 py-4 text-xs font-mono">
                                        OD: {rx.rightEye.sph.toFixed(2)} / {rx.rightEye.cyl.toFixed(2)}<br/>
                                        OI: {rx.leftEye.sph.toFixed(2)} / {rx.leftEye.cyl.toFixed(2)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex space-x-2">
                                            <Button variant="ghost" size="sm" onClick={() => handleDownloadPdf(rx)} themeColor={themeColor} title="Descargar PDF"><i className="fa-solid fa-file-pdf"></i></Button>
                                            <Button variant="ghost" size="sm" onClick={() => handleReuseInPOS(rx)} themeColor={themeColor} title="Reutilizar para Venta"><i className="fa-solid fa-cash-register"></i></Button>
                                            {onDelete && <Button variant="danger-ghost" size="sm" onClick={() => handleDelete(rx.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredPrescriptions.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="text-center py-10 text-gray-500">No se encontraron recetas emitidas.</td>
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

const CertificatesGenerator: React.FC<{ customers: Customer[]; themeColor: string; specialistName: string; }> = ({ customers, themeColor, specialistName }) => {
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [type, setType] = useState<'Asistencia' | 'Diagnostico'>('Asistencia');
    const [content, setContent] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    useEffect(() => {
        const storedTemplate = localStorage.getItem(`cert_template_${type}`);
        if (storedTemplate && !content) setContent(storedTemplate);
        else if (!content) {
            if (type === 'Asistencia') setContent(`Certifico que el paciente [PACIENTE], RUT [RUT], asistió a control oftalmológico el día de hoy.\n\nSe extiende el presente certificado para los fines que estime conveniente.`);
            else setContent(`Paciente: [PACIENTE]\nRUT: [RUT]\n\nDiagnóstico Refractivo:\nOD: \nOI: \n\nObservaciones:\nSe sugiere uso permanente de corrección óptica.`);
        }
    }, [type]);

    const handleGeneratePDF = () => {
        if (!selectedCustomer) { alert("Seleccione un paciente."); return; }
        const doc = new jsPDF();
        doc.setFontSize(18).setFont('helvetica', 'bold').setTextColor(themeColor);
        doc.text(type === 'Asistencia' ? 'CERTIFICADO DE ASISTENCIA' : 'INFORME DE DIAGNÓSTICO', 105, 30, { align: 'center' });
        doc.setFontSize(10).setFont('helvetica', 'normal').setTextColor(100);
        doc.text(`Fecha: ${new Date(date).toLocaleDateString('es-CL')}`, 195, 20, { align: 'right' });
        
        let bodyText = content.replace('[PACIENTE]', selectedCustomer.name).replace('[RUT]', selectedCustomer.rut);
        doc.setFontSize(12).setTextColor(0);
        const splitText = doc.splitTextToSize(bodyText, 170);
        doc.text(splitText, 20, 60);

        const yPos = 240;
        doc.setLineWidth(0.5); doc.line(70, yPos, 140, yPos);
        doc.setFontSize(11).setFont('helvetica', 'bold'); doc.text(specialistName, 105, yPos + 6, { align: 'center' });
        doc.setFontSize(10).setFont('helvetica', 'normal'); doc.text('Especialista Oftálmico', 105, yPos + 11, { align: 'center' });
        doc.save(`Certificado_${type}_${selectedCustomer.name.replace(/\s+/g, '_')}.pdf`);
    };

    const filteredCustomers = useMemo(() => {
        if (!searchTerm) return [];
        const lower = searchTerm.toLowerCase();
        return customers.filter(c => c.name.toLowerCase().includes(lower) || c.rut.includes(lower)).slice(0, 5);
    }, [searchTerm, customers]);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Datos del Certificado">
                <div className="space-y-4">
                    <div className="relative">
                        <Input label="Buscar Paciente" value={selectedCustomer ? selectedCustomer.name : searchTerm} onChange={e => { setSearchTerm(e.target.value); setSelectedCustomer(null); }} placeholder="Nombre o RUT..." />
                        {selectedCustomer && <button onClick={() => {setSelectedCustomer(null); setSearchTerm('')}} className="absolute right-2 top-9 text-gray-400 hover:text-red-500"><i className="fa-solid fa-times"></i></button>}
                        {!selectedCustomer && searchTerm && filteredCustomers.length > 0 && (
                            <ul className="absolute z-10 w-full bg-white border rounded shadow-lg mt-1">
                                {filteredCustomers.map(c => <li key={c.id} onClick={() => setSelectedCustomer(c)} className="p-2 hover:bg-gray-100 cursor-pointer">{c.name} ({c.rut})</li>)}
                            </ul>
                        )}
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Tipo de Documento</label>
                        <select value={type} onChange={(e) => setType(e.target.value as any)} className="block w-full rounded-md border-gray-300 shadow-sm p-2 bg-white">
                            <option value="Asistencia">Certificado de Asistencia</option>
                            <option value="Diagnostico">Informe de Diagnóstico</option>
                        </select>
                    </div>
                    <Input label="Fecha Emisión" type="date" value={date} onChange={e => setDate(e.target.value)} />
                </div>
            </Card>
            <Card title="Contenido y Vista Previa">
                <div className="space-y-4">
                    <label className="block text-sm font-medium text-gray-700">Cuerpo del Documento</label>
                    <textarea value={content} onChange={e => setContent(e.target.value)} rows={10} className="block w-full rounded-md border-gray-300 shadow-sm p-3 bg-gray-50 text-sm"></textarea>
                    <p className="text-xs text-gray-500">Variables: [PACIENTE], [RUT]</p>
                    <Button onClick={handleGeneratePDF} themeColor={themeColor} disabled={!selectedCustomer} className="w-full"><i className="fa-solid fa-file-pdf mr-2"></i> Generar PDF</Button>
                </div>
            </Card>
        </div>
    );
};

const SpecialistStats: React.FC<{ appointments: Appointment[]; specialistName: string; themeColor: string; }> = ({ appointments, specialistName, themeColor }) => {
    const stats = useMemo(() => {
        const today = new Date().toISOString().split('T')[0];
        const currentMonth = new Date().toISOString().slice(0, 7);
        const apptsToday = appointments.filter(a => a.date === today);
        const apptsMonth = appointments.filter(a => a.date.startsWith(currentMonth));
        const attendedMonth = apptsMonth.filter(a => a.status === 'Atendido' || a.status === 'Completada').length;
        const totalMonth = apptsMonth.length;
        return { todayCount: apptsToday.length, monthCount: totalMonth, attendedMonth, attendanceRate: totalMonth > 0 ? Math.round((attendedMonth / totalMonth) * 100) : 0 };
    }, [appointments]);

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="text-center"><div className="text-4xl font-bold text-blue-600 mb-2">{stats.todayCount}</div><div className="text-gray-500 font-medium">Pacientes Hoy</div></Card>
            <Card className="text-center"><div className="text-4xl font-bold text-purple-600 mb-2">{stats.attendedMonth}</div><div className="text-gray-500 font-medium">Atendidos este Mes</div></Card>
            <Card className="text-center"><div className="text-4xl font-bold" style={{color: themeColor}}>{stats.attendanceRate}%</div><div className="text-gray-500 font-medium">Tasa de Asistencia</div></Card>
        </div>
    );
};

const SpecialistSettings: React.FC<{ themeColor: string }> = ({ themeColor }) => {
    const [asistenciaTemplate, setAsistenciaTemplate] = useState('');
    const [diagnosticoTemplate, setDiagnosticoTemplate] = useState('');

    useEffect(() => {
        setAsistenciaTemplate(localStorage.getItem('cert_template_Asistencia') || '');
        setDiagnosticoTemplate(localStorage.getItem('cert_template_Diagnostico') || '');
    }, []);

    const handleSave = () => {
        if(asistenciaTemplate) localStorage.setItem('cert_template_Asistencia', asistenciaTemplate);
        if(diagnosticoTemplate) localStorage.setItem('cert_template_Diagnostico', diagnosticoTemplate);
        alert("Plantillas guardadas localmente.");
    };

    return (
        <Card title="Configuración de Plantillas">
            <div className="space-y-6">
                <div><label className="block text-sm font-medium text-gray-700 mb-2">Plantilla Asistencia</label><textarea value={asistenciaTemplate} onChange={e => setAsistenciaTemplate(e.target.value)} rows={4} className="w-full border rounded-md p-2 text-sm" placeholder="Dejar en blanco para usar defecto..." /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-2">Plantilla Diagnóstico</label><textarea value={diagnosticoTemplate} onChange={e => setDiagnosticoTemplate(e.target.value)} rows={4} className="w-full border rounded-md p-2 text-sm" placeholder="Dejar en blanco para usar defecto..." /></div>
                <div className="flex justify-end"><Button onClick={handleSave} themeColor={themeColor}>Guardar Ajustes</Button></div>
            </div>
        </Card>
    );
};

// --- NEW ATTENTION MODAL ---
interface AttentionModalProps {
    isOpen: boolean;
    onClose: () => void;
    appointment: Appointment;
    customer: Customer;
    themeColor: string;
    onSaveAttention: (customerData: Partial<Customer>, prescription: Prescription) => void;
    onViewHistory: (customer: Customer) => void;
    logoUrl: string | null;
    currentSpecialist: Ophthalmologist | undefined;
}

const AttentionModal: React.FC<AttentionModalProps> = ({ isOpen, onClose, appointment, customer, themeColor, onSaveAttention, onViewHistory, logoUrl, currentSpecialist }) => {
    const [formCustomer, setFormCustomer] = useState<Partial<Customer>>({});
    const [clinicalObservations, setClinicalObservations] = useState('');
    const [prescriptionsAndTreatments, setPrescriptionsAndTreatments] = useState('');
    const [previousDiagnosis, setPreviousDiagnosis] = useState('');
    
    const [prescription, setPrescription] = useState<{
        rightEye: { sph: string, cyl: string, axis: string },
        leftEye: { sph: string, cyl: string, axis: string },
        add: string,
        pd: string,
        heightOD: string,
        heightOI: string,
        prismaOD: string, prismaBaseOD: string,
        prismaOI: string, prismaBaseOI: string,
        avOD: string, avOI: string, avBinocular: string,
    }>({
        rightEye: { sph: '0.00', cyl: '0.00', axis: '0' },
        leftEye: { sph: '0.00', cyl: '0.00', axis: '0' },
        add: '',
        pd: '',
        heightOD: '', heightOI: '',
        prismaOD: '', prismaBaseOD: 'Nasal',
        prismaOI: '', prismaBaseOI: 'Nasal',
        avOD: '', avOI: '', avBinocular: '',
    });
    
    // Additional fields for the form
    const [prevision, setPrevision] = useState('');
    const [insurance, setInsurance] = useState('');

    useEffect(() => {
        if (isOpen) {
            setFormCustomer({
                name: customer.name,
                rut: customer.rut,
                phone: customer.phone,
                address: customer.address || '',
                birthDate: customer.birthDate,
                sex: customer.sex || 'Masculino'
            });
            setPrevision(appointment.prevision || '');
            if (appointment.prevision && appointment.prevision.includes(':')) {
                const parts = appointment.prevision.split(':');
                setPrevision(parts[0].trim());
                setInsurance(parts[1].trim());
            }
            
            // Extract Previous Diagnosis from last prescription's clinical observations
            const lastRx = customer.prescriptions?.length 
                ? [...customer.prescriptions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0] 
                : null;
            
            let prevDiagText = '';
            if (lastRx?.observations) {
                // Try to extract strict block [OBSERVACIONES CLÍNICAS]
                const match = lastRx.observations.match(/\[OBSERVACIONES CLÍNICAS\]\n([\s\S]*?)(\n\n\[|$)/);
                if (match && match[1]) {
                    prevDiagText = match[1].trim();
                } else if (!lastRx.observations.includes('[')) {
                     // Legacy support for older records
                     prevDiagText = lastRx.observations;
                }
            }
            setPreviousDiagnosis(prevDiagText);

            // Reset Prescription and Notes
            setClinicalObservations('');
            setPrescriptionsAndTreatments('');
            setPrescription({
                rightEye: { sph: '0.00', cyl: '0.00', axis: '0' },
                leftEye: { sph: '0.00', cyl: '0.00', axis: '0' },
                add: '', pd: '',
                heightOD: '', heightOI: '',
                prismaOD: '', prismaBaseOD: 'Nasal',
                prismaOI: '', prismaBaseOI: 'Nasal',
                avOD: '', avOI: '', avBinocular: '',
            });
        }
    }, [isOpen, customer, appointment]);

    const handleCustomerChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormCustomer(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleEyeChange = (eye: 'rightEye' | 'leftEye', field: string, value: string) => {
        setPrescription(prev => ({
            ...prev,
            [eye]: { ...prev[eye], [field]: value }
        }));
    };

    const handleSave = () => {
        const pFloat = (v: string) => parseFloat(v) || 0;
        const pInt = (v: string) => parseInt(v) || 0;

        let finalNotes = '';
        if (previousDiagnosis) finalNotes += `[DIAGNÓSTICO ANTERIOR]\n${previousDiagnosis}\n\n`;
        if (clinicalObservations) finalNotes += `[OBSERVACIONES CLÍNICAS]\n${clinicalObservations}\n\n`;
        if (prescriptionsAndTreatments) finalNotes += `[INDICACIONES Y TRATAMIENTOS]\n${prescriptionsAndTreatments}\n\n`;

        // Append AV to notes if present
        if (prescription.avOD || prescription.avOI || prescription.avBinocular) {
            finalNotes += `[AGUDEZA VISUAL]\nOD: ${prescription.avOD || '-'} | OI: ${prescription.avOI || '-'} | Binocular: ${prescription.avBinocular || '-'}`;
        }

        const newRx: Prescription = {
            id: `rx-${Date.now()}`,
            patientName: formCustomer.name!,
            patientRUT: formCustomer.rut!,
            patientBirthDate: formCustomer.birthDate,
            date: formatDateToString(new Date()),
            time: new Date().toTimeString().slice(0,5),
            ophthalmologistId: appointment.ophthalmologistId || 'unknown',
            ophthalmologistName: appointment.ophthalmologistName || 'Especialista',
            rightEye: {
                sph: pFloat(prescription.rightEye.sph),
                cyl: pFloat(prescription.rightEye.cyl),
                axis: pInt(prescription.rightEye.axis)
            },
            leftEye: {
                sph: pFloat(prescription.leftEye.sph),
                cyl: pFloat(prescription.leftEye.cyl),
                axis: pInt(prescription.leftEye.axis)
            },
            add: prescription.add ? pFloat(prescription.add) : undefined,
            pdLejos: prescription.pd ? pFloat(prescription.pd) : undefined,
            alturaOD: prescription.heightOD ? pFloat(prescription.heightOD) : undefined,
            alturaOI: prescription.heightOI ? pFloat(prescription.heightOI) : undefined,
            prismaOD: prescription.prismaOD ? pFloat(prescription.prismaOD) : undefined,
            prismaBaseOD: prescription.prismaOD ? (prescription.prismaBaseOD as any) : undefined,
            prismaOI: prescription.prismaOI ? pFloat(prescription.prismaOI) : undefined,
            prismaBaseOI: prescription.prismaOI ? (prescription.prismaBaseOI as any) : undefined,
            observations: finalNotes,
            branchId: appointment.branchId,
            tenantId: appointment.tenantId,
            prescriptionType: 'eyeglasses'
        };

        const updatedCustomerData = {
            ...formCustomer,
            address: formCustomer.address,
            sex: formCustomer.sex
        };

        onSaveAttention(updatedCustomerData, newRx);
    };

    const handlePrint = async () => {
        const doc = new jsPDF();
        let finalY = 0;

        // 1. Logo
        if (logoUrl) {
            try {
                const base64Image = await loadImageAsBase64(logoUrl);
                const imgProps = doc.getImageProperties(base64Image);
                const imgWidth = 40;
                const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
                doc.addImage(base64Image, 'PNG', 15, 12, imgWidth, imgHeight);
            } catch (error) {
                console.error("Failed to load image for PDF.", error);
                doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
            }
        } else {
            doc.setFontSize(20).setFont('helvetica', 'bold').text('Bono Ópticas', 15, 20);
        }

        // 2. Date & Title
        doc.setFontSize(10).setFont('helvetica', 'normal');
        doc.text(`Fecha: ${new Date().toLocaleDateString('es-CL')}`, 195, 20, { align: 'right' });
        doc.setFontSize(18).setFont('helvetica', 'bold');
        doc.text('Ficha de Atención Clínica', 105, 35, { align: 'center' });

        // 3. Patient Info
        const age = getAge(formCustomer.birthDate);
        autoTable(doc, {
            startY: 45,
            body: [
                [`Paciente: ${formCustomer.name}`, `RUT: ${formCustomer.rut}`, `Edad: ${age ? `${age} años` : 'N/A'}`],
                [`Teléfono: ${formCustomer.phone || '-'}`, `Dirección: ${formCustomer.address || '-'}`]
            ],
            theme: 'plain',
            styles: { fontSize: 10, cellPadding: 2 }
        });
        finalY = (doc as any).lastAutoTable.finalY;

        // 4. Rx Table (Screenshot 1 Content)
        const pFloat = (v: string) => parseFloat(v) || 0;
        const addVal = pFloat(prescription.add);
        
        // Prepare table data
        const bodyRows: RowInput[] = [
            ['OD Lejos', prescription.rightEye.sph, prescription.rightEye.cyl, prescription.rightEye.axis, prescription.heightOD || '-', prescription.prismaOD || '-', prescription.prismaOD ? prescription.prismaBaseOD : '-', prescription.avOD || '-'],
            ['OI Lejos', prescription.leftEye.sph, prescription.leftEye.cyl, prescription.leftEye.axis, prescription.heightOI || '-', prescription.prismaOI || '-', prescription.prismaOI ? prescription.prismaBaseOI : '-', prescription.avOI || '-']
        ];

        // 5. Calculation with ADD (Near Vision)
        if (addVal > 0) {
            const nearSphOD = (pFloat(prescription.rightEye.sph) + addVal).toFixed(2);
            const nearSphOI = (pFloat(prescription.leftEye.sph) + addVal).toFixed(2);
            bodyRows.push(
                [{ content: `ADD: ${addVal.toFixed(2)}`, colSpan: 8, styles: { fontStyle: 'bold', halign: 'center', fillColor: '#f3f4f6' } }],
                ['OD Cerca', nearSphOD, prescription.rightEye.cyl, prescription.rightEye.axis, '-', '-', '-', '-'],
                ['OI Cerca', nearSphOI, nearSphOI, prescription.leftEye.axis, '-', '-', '-', '-']
            );
        }

        autoTable(doc, {
            startY: finalY + 5,
            head: [['Ojo', 'Esfera', 'Cilindro', 'Eje', 'Alt (mm)', 'Prisma', 'Base', 'AV']],
            body: bodyRows,
            theme: 'grid',
            headStyles: { fillColor: themeColor, halign: 'center' },
            columnStyles: { 0: { fontStyle: 'bold' } },
            styles: { halign: 'center' }
        });
        finalY = (doc as any).lastAutoTable.finalY;

        // 6. Prescriptions and Treatments
        if (prescriptionsAndTreatments) {
            doc.setFontSize(12).setFont('helvetica', 'bold').text('Prescripciones y Tratamientos', 15, finalY + 10);
            doc.setFontSize(10).setFont('helvetica', 'normal');
            const splitText = doc.splitTextToSize(prescriptionsAndTreatments, 180);
            doc.text(splitText, 15, finalY + 16);
            finalY += 20 + (splitText.length * 5);
        } else {
            finalY += 10;
        }

        // 7. Footer: Specialist Info & Signature
        const signatureY = Math.max(finalY + 30, 250);
        doc.setLineWidth(0.5);
        doc.line(120, signatureY, 190, signatureY); // Signature line
        
        doc.setFontSize(11).setFont('helvetica', 'bold');
        doc.text(currentSpecialist?.name || 'Especialista', 155, signatureY + 5, { align: 'center' });
        
        doc.setFontSize(10).setFont('helvetica', 'normal');
        doc.text(`RUT: ${currentSpecialist?.rut || '-'}`, 155, signatureY + 10, { align: 'center' });
        doc.text('Especialista Oftálmico', 155, signatureY + 15, { align: 'center' });

        doc.save(`Ficha_Clinica_${formCustomer.name?.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const age = getAge(formCustomer.birthDate);

    return (
        <Modal 
            isOpen={isOpen} 
            onClose={onClose} 
            title="Ficha de Atención Clínica" 
            maxWidth="sm:max-w-4xl"
            footer={
                <div className="flex justify-between w-full">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={handlePrint} title="Imprimir Ficha">
                            <i className="fa-solid fa-print mr-2"></i>Imprimir
                        </Button>
                        <Button onClick={handleSave} themeColor={themeColor}><i className="fa-solid fa-check mr-2"></i>Finalizar Atención</Button>
                    </div>
                </div>
            }
        >
            <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-2">
                {/* 1. Patient Demographics */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <div className="flex justify-between items-center mb-3">
                        <h4 className="font-bold text-gray-800 border-b pb-1">1. Datos del Paciente</h4>
                        <div className="text-xs text-gray-500 text-right">
                            <p>Fecha Actual: {new Date().toLocaleDateString('es-CL')}</p>
                            <p>Última Visita: {customer.lastVisit || 'N/A'}</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                        <Input label="Nombre" name="name" value={formCustomer.name || ''} disabled onChange={() => {}} />
                        <Input label="RUT" name="rut" value={formCustomer.rut || ''} disabled onChange={() => {}} />
                        <Input label="Teléfono" name="phone" value={formCustomer.phone || ''} onChange={handleCustomerChange} />
                        <Input label="Dirección" name="address" value={formCustomer.address || ''} onChange={handleCustomerChange} placeholder="Calle 123, Comuna" />
                        
                        <DatePickerInput 
                            label="Fecha Nacimiento" 
                            selected={parseDateString(formCustomer.birthDate)} 
                            onChange={(date) => setFormCustomer(prev => ({ ...prev, birthDate: formatDateToString(date) }))} 
                            disabled={!!customer.birthDate} 
                        />
                        <Input label="Edad" value={age ? `${age} años` : ''} disabled onChange={() => {}} />
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">Sexo Genético</label>
                            <select name="sex" value={formCustomer.sex} onChange={handleCustomerChange} className="w-full p-2 border rounded-md text-sm bg-white text-gray-900 border-gray-300">
                                <option value="Masculino">Masculino</option>
                                <option value="Femenino">Femenino</option>
                            </select>
                        </div>
                        <Input label="Previsión" value={prevision} onChange={e => setPrevision(e.target.value)} />
                        <Input label="Seguro" value={insurance} onChange={e => setInsurance(e.target.value)} placeholder="Compañía" />
                        
                        <div className="col-span-2 md:col-span-3">
                             <label className="block text-sm font-medium text-gray-700 mb-1">Diagnóstico Anterior / Anamnesis</label>
                             <textarea 
                                value={previousDiagnosis}
                                onChange={e => setPreviousDiagnosis(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white text-gray-900"
                                rows={2}
                                placeholder="Sin antecedentes registrados. Ingrese anamnesis aquí si es necesario..."
                                maxLength={2000}
                             />
                        </div>
                    </div>
                </div>

                {/* History Link */}
                <div className="flex justify-center">
                    <Button variant="secondary" className="w-full md:w-auto" onClick={() => onViewHistory(customer)}>
                        <i className="fa-solid fa-history mr-2"></i>Ver Ficha Clínica Anterior / Historial
                    </Button>
                </div>

                {/* 2. Clinical Observations */}
                <div className="border p-4 rounded-lg bg-yellow-50/50 border-yellow-200">
                    <h4 className="font-bold text-gray-800 mb-3 border-b border-yellow-300 pb-1">2. Observaciones Clínicas</h4>
                    <textarea 
                        className="w-full p-3 border border-yellow-300 rounded-md text-sm bg-white text-gray-900 focus:ring-yellow-500 focus:border-yellow-500 h-full" 
                        rows={3} 
                        placeholder="Anamnesis, antecedentes, motivo de consulta, hallazgos biomicroscopía, fondo de ojo..." 
                        value={clinicalObservations}
                        onChange={e => setClinicalObservations(e.target.value)}
                        maxLength={2000}
                    />
                    <div className="text-right text-xs text-gray-500 mt-1">{clinicalObservations.length}/2000</div>
                </div>

                {/* 3. Prescription Form */}
                <div className="border p-4 rounded-lg">
                    <h4 className="font-bold text-gray-800 mb-3 border-b pb-1">3. Ingreso de Receta</h4>
                    <div className="space-y-2">
                        {/* Headers */}
                        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-2 text-center text-xs font-bold text-gray-500 mb-1 px-2">
                           <div className="col-span-1">OJO</div>
                           <div className="col-span-2">ESF</div>
                           <div className="col-span-2">CIL</div>
                           <div className="col-span-2">GRAD</div>
                           <div className="col-span-2">ALT (mm)</div>
                           <div className="col-span-2">PRISMA</div>
                           <div className="col-span-2">BASE</div>
                           <div className="col-span-2">AV</div>
                        </div>

                        {/* OD Row */}
                        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-2 items-center px-2 bg-white rounded border border-gray-200 py-2">
                           <div className="col-span-1 font-bold text-blue-800 text-center">OD</div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="sphOD" value={prescription.rightEye.sph} onChange={e => handleEyeChange('rightEye', 'sph', e.target.value)} placeholder="0.00" min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="cylOD" value={prescription.rightEye.cyl} onChange={e => handleEyeChange('rightEye', 'cyl', e.target.value)} placeholder="0.00" min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="axisOD" value={prescription.rightEye.axis} onChange={e => handleEyeChange('rightEye', 'axis', e.target.value)} placeholder="0" step={1} min={0} max={180} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="hOD" value={prescription.heightOD} onChange={e => setPrescription(p => ({...p, heightOD: e.target.value}))} placeholder="-" step={0.5} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="prismaOD" value={prescription.prismaOD} onChange={e => setPrescription(p => ({...p, prismaOD: e.target.value}))} placeholder="-" step={0.25} /></div>
                           <div className="col-span-2"><BaseSelect value={prescription.prismaBaseOD} onChange={v => setPrescription(p => ({...p, prismaBaseOD: v}))} /></div>
                           <div className="col-span-2">
                               <input 
                                   className={prescriptionInputClass} 
                                   value={prescription.avOD} 
                                   onChange={e => setPrescription(p => ({...p, avOD: e.target.value}))} 
                                   placeholder="20/20" 
                               />
                           </div>
                        </div>

                        {/* OI Row */}
                        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-2 items-center px-2 bg-white rounded border border-gray-200 py-2">
                           <div className="col-span-1 font-bold text-blue-800 text-center">OI</div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="sphOI" value={prescription.leftEye.sph} onChange={e => handleEyeChange('leftEye', 'sph', e.target.value)} placeholder="0.00" min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="cylOI" value={prescription.leftEye.cyl} onChange={e => handleEyeChange('leftEye', 'cyl', e.target.value)} placeholder="0.00" min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="axisOI" value={prescription.leftEye.axis} onChange={e => handleEyeChange('leftEye', 'axis', e.target.value)} placeholder="0" step={1} min={0} max={180} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="hOI" value={prescription.heightOI} onChange={e => setPrescription(p => ({...p, heightOI: e.target.value}))} placeholder="-" step={0.5} /></div>
                           <div className="col-span-2"><StepperInput className={prescriptionInputClass} name="prismaOI" value={prescription.prismaOI} onChange={e => setPrescription(p => ({...p, prismaOI: e.target.value}))} placeholder="-" step={0.25} /></div>
                           <div className="col-span-2"><BaseSelect value={prescription.prismaBaseOI} onChange={v => setPrescription(p => ({...p, prismaBaseOI: v}))} /></div>
                           <div className="col-span-2">
                               <input 
                                   className={prescriptionInputClass} 
                                   value={prescription.avOI} 
                                   onChange={e => setPrescription(p => ({...p, avOI: e.target.value}))} 
                                   placeholder="20/20" 
                               />
                           </div>
                        </div>

                        {/* AV ODI Row */}
                        <div className="grid grid-cols-[repeat(15,minmax(0,1fr))] gap-2 items-center px-2 py-1">
                            <div className="col-span-13 text-right text-xs font-bold text-gray-500 pr-2">AV ODI</div>
                            <div className="col-span-2">
                                <input 
                                   className={prescriptionInputClass} 
                                   value={prescription.avBinocular} 
                                   onChange={e => setPrescription(p => ({...p, avBinocular: e.target.value}))} 
                                   placeholder="20/20" 
                               />
                            </div>
                        </div>

                        {/* Other Params */}
                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <div className="grid grid-cols-2 gap-3">
                                <StepperInput className={prescriptionInputClass} name="add" value={prescription.add} onChange={e => setPrescription(p => ({...p, add: e.target.value}))} placeholder="ADD" min={0} max={4} />
                                <StepperInput className={prescriptionInputClass} name="pd" value={prescription.pd} onChange={e => setPrescription(p => ({...p, pd: e.target.value}))} placeholder="DP" step={0.5} min={40} max={80} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4. Prescriptions and Treatments */}
                <div className="border p-4 rounded-lg bg-blue-50/50 border-blue-200">
                    <h4 className="font-bold text-gray-800 mb-3 border-b border-blue-300 pb-1">4. Prescripciones y Tratamientos</h4>
                    <textarea 
                        className="w-full p-3 border border-blue-300 rounded-md text-sm bg-white text-gray-900 focus:ring-blue-500 focus:border-blue-500 h-full" 
                        rows={3} 
                        placeholder="Indicaciones, medicamentos, plan de manejo, derivaciones..." 
                        value={prescriptionsAndTreatments}
                        onChange={e => setPrescriptionsAndTreatments(e.target.value)}
                    />
                </div>
            </div>
        </Modal>
    );
};


const SpecialistAttention: React.FC<SpecialistAttentionProps> = (props) => {
    const [activeTab, setActiveTab] = useState('Lista del Día');
    
    // Modal State
    const [isAttentionModalOpen, setIsAttentionModalOpen] = useState(false);
    const [attentionAppointment, setAttentionAppointment] = useState<Appointment | null>(null);
    const [attentionCustomer, setAttentionCustomer] = useState<Customer | null>(null);

    const specialistId = useMemo(() => {
        if (!props.currentUser) return undefined;
        // Strict match: Username must match sanitized RUT of specialist
        const cleanUsername = props.currentUser.username.toLowerCase().trim();
        const specialist = props.ophthalmologists.find(op => {
            const cleanOpRut = op.rut.replace(/\./g, '').replace(/-/g, '').toLowerCase().trim();
            return cleanOpRut === cleanUsername;
        });
        return specialist ? specialist.id : undefined;
    }, [props.currentUser, props.ophthalmologists]);

    const specialistName = useMemo(() => {
        const spec = props.ophthalmologists.find(op => op.id === specialistId);
        return spec ? spec.name : props.currentUser.name;
    }, [specialistId, props.ophthalmologists, props.currentUser]);

    const currentSpecialist = useMemo(() => props.ophthalmologists.find(op => op.id === specialistId), [specialistId, props.ophthalmologists]);

    if (!specialistId) {
        return (
            <div className="flex items-center justify-center h-full p-4">
                <div className="p-8 text-center bg-yellow-50 rounded-lg border border-yellow-200 text-yellow-800 max-w-lg shadow-lg">
                    <i className="fa-solid fa-user-lock text-5xl mb-4 text-yellow-600"></i>
                    <h2 className="text-2xl font-bold mb-3">Acceso Restringido</h2>
                    <p className="mb-4 text-lg">
                        Este módulo es exclusivo para especialistas registrados. 
                    </p>
                    <div className="bg-yellow-100 p-4 rounded-md text-sm text-left">
                        <p className="font-semibold mb-1">Causa del problema:</p>
                        <ul className="list-disc list-inside space-y-1">
                            <li>Su usuario actual (<strong>{props.currentUser.username}</strong>) no coincide con el RUT de ningún especialista en el sistema.</li>
                            <li>Asegúrese de estar ingresado en "Gestión de Especialistas".</li>
                        </ul>
                    </div>
                    <Button onClick={() => props.onNavigate('Panel de Control')} className="mt-6 bg-yellow-600 hover:bg-yellow-700 text-white w-full">
                        <i className="fa-solid fa-arrow-left mr-2"></i> Volver al Inicio
                    </Button>
                </div>
            </div>
        );
    }

    const myAppointments = useMemo(() => {
        return props.appointments.filter(a => {
            const spec = props.ophthalmologists.find(op => op.id === specialistId);
            return spec ? a.ophthalmologistName === spec.name : false;
        });
    }, [props.appointments, specialistId, props.ophthalmologists]);

    const myPrescriptions = useMemo(() => {
        // Safe access to props.prescriptions
        return (props.prescriptions || []).filter(p => p.ophthalmologistId === specialistId);
    }, [props.prescriptions, specialistId]);

    const todayAppointments = useMemo(() => {
        const now = new Date();
        // Use local date string to match appointment date format YYYY-MM-DD correctly in local time
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        return myAppointments.filter(a => a.date === today);
    }, [myAppointments]);

    const handleNavigateToPatient = (customer: Customer) => props.onNavigate('Detalle Cliente', customer);

    const handleOpenAttention = (appt: Appointment) => {
        const customer = props.customers.find(c => c.id === appt.customerId);
        if (customer) {
            setAttentionAppointment(appt);
            setAttentionCustomer(customer);
            setIsAttentionModalOpen(true);
        } else {
            alert("No se encontró la información del cliente asociado a esta cita.");
        }
    };

    const handleSaveAttention = (customerData: Partial<Customer>, rx: Prescription) => {
        if (!attentionCustomer || !attentionAppointment) return;

        // 1. Update Customer (add RX, update fields)
        props.setCustomers(prev => prev.map(c => {
            if (c.id === attentionCustomer.id) {
                return {
                    ...c,
                    ...customerData,
                    prescriptions: [...c.prescriptions, rx],
                    lastVisit: rx.date
                };
            }
            return c;
        }));

        // 2. Add Prescription to Global State
        props.onAddPrescription(rx);

        // 3. Update Appointment Status
        props.onUpdateAppointment({ ...attentionAppointment, status: 'Atendido' });

        setIsAttentionModalOpen(false);
        setAttentionAppointment(null);
        setAttentionCustomer(null);
        alert("Atención finalizada y guardada exitosamente.");
    };

    const tabs = [
        { id: 'Agenda', icon: 'fa-calendar-days', label: 'Mi Agenda' },
        { id: 'Lista del Día', icon: 'fa-list-check', label: 'Lista del Día' },
        { id: 'Pacientes', icon: 'fa-users', label: 'Pacientes' },
        { id: 'Recetas', icon: 'fa-file-prescription', label: 'Recetas' },
        { id: 'Certificados', icon: 'fa-file-signature', label: 'Certificados' },
        { id: 'Estadísticas', icon: 'fa-chart-pie', label: 'Estadísticas' },
        { id: 'Ajustes', icon: 'fa-cog', label: 'Ajustes' },
    ];

    return (
        <div className="space-y-6">
            <div className="bg-white p-4 rounded-lg shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center border-l-4 gap-4" style={{ borderLeftColor: props.themeColor }}>
                <div>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1">Sesión de Especialista</p>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <i className="fa-solid fa-user-doctor text-xl" style={{ color: props.themeColor }}></i>
                        {specialistName}
                    </h2>
                    {currentSpecialist?.specialty && <p className="text-sm text-gray-600 mt-1">{currentSpecialist.specialty}</p>}
                </div>
                <div className="text-right bg-gray-50 px-3 py-1 rounded-md border border-gray-200">
                    <p className="text-xs text-gray-400 font-semibold uppercase">Identificación</p>
                    <p className="text-sm font-mono text-gray-600">{currentSpecialist?.rut}</p>
                </div>
            </div>

            <div className="bg-white p-2 rounded-lg shadow-sm overflow-x-auto">
                <nav className="flex space-x-2 min-w-max">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-4 py-2 rounded-md font-semibold text-sm transition-all flex items-center gap-2 ${
                                activeTab === tab.id ? 'text-white shadow-md' : 'text-gray-600 hover:bg-gray-100'
                            }`}
                            style={activeTab === tab.id ? { backgroundColor: props.themeColor } : {}}
                        >
                            <i className={`fa-solid ${tab.icon}`}></i>
                            {tab.label}
                        </button>
                    ))}
                </nav>
            </div>

            <div className="animate-fade-in">
                {activeTab === 'Agenda' && <Agenda {...props} lockedSpecialistId={specialistId} />}
                {activeTab === 'Lista del Día' && (
                    <Card title={`Pacientes del Día - ${new Date().toLocaleDateString('es-CL')}`}>
                        <DailyList 
                            appointments={todayAppointments} 
                            onStatusChange={(appt, status) => props.onUpdateAppointment({ ...appt, status })} 
                            onOpenAttention={handleOpenAttention}
                            customers={props.customers} 
                            themeColor={props.themeColor} 
                        />
                    </Card>
                )}
                {activeTab === 'Pacientes' && (
                    <SpecialistPatientList 
                        customers={props.customers} 
                        setCustomers={props.setCustomers} 
                        specialistId={specialistId} 
                        specialistName={specialistName} 
                        themeColor={props.themeColor} 
                        onViewHistory={handleNavigateToPatient} 
                        appointments={props.appointments}
                        branchId={props.branch?.id || ''}
                        tenantId={props.currentUser.tenantId || ''}
                    />
                )}
                {activeTab === 'Recetas' && (
                    <SpecialistPrescriptionList 
                        prescriptions={myPrescriptions}
                        onNavigate={props.onNavigate}
                        themeColor={props.themeColor}
                        logoUrl={props.logoUrl}
                        currentBranch={props.branch}
                        onDelete={props.onDeletePrescription}
                    />
                )}
                {activeTab === 'Certificados' && <CertificatesGenerator customers={props.customers} themeColor={props.themeColor} specialistName={specialistName} />}
                {activeTab === 'Estadísticas' && <SpecialistStats appointments={myAppointments} specialistName={specialistName} themeColor={props.themeColor} />}
                {activeTab === 'Ajustes' && <SpecialistSettings themeColor={props.themeColor} />}
            </div>

            {attentionAppointment && attentionCustomer && (
                <AttentionModal
                    isOpen={isAttentionModalOpen}
                    onClose={() => setIsAttentionModalOpen(false)}
                    appointment={attentionAppointment}
                    customer={attentionCustomer}
                    themeColor={props.themeColor}
                    onSaveAttention={handleSaveAttention}
                    onViewHistory={handleNavigateToPatient}
                    logoUrl={props.logoUrl}
                    currentSpecialist={currentSpecialist}
                />
            )}
        </div>
    );
};

export default SpecialistAttention;
