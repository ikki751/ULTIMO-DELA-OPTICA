
import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Input from '../ui/Input';
import StepperInput from '../ui/StepperInput';
import DatePickerInput from '../ui/DatePickerInput';
import { Prescription, Customer, EyeData, StockLensDetails, ContactLensDetails, Ophthalmologist } from '../../types';
import { formatDateToString, parseDateString, formatCurrency } from '../../utils/formatter';
import { DEFAULTS } from '../../utils/opticalCalculations';

interface ManualPrescriptionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (prescription: Prescription, price?: number) => void;
    customer: Customer;
    themeColor: string;
    branchId: string;
    tenantId: string;
    ophthalmologists: Ophthalmologist[];
}

const emptyEyeData: EyeData = { sph: 0, cyl: 0, axis: 0 };

const ManualPrescriptionModal: React.FC<ManualPrescriptionModalProps> = ({
    isOpen,
    onClose,
    onSave,
    customer,
    themeColor,
    branchId,
    tenantId,
    ophthalmologists
}) => {
    const [date, setDate] = useState(formatDateToString(new Date()));
    
    // Doctor Selection State
    const [selectedOpId, setSelectedOpId] = useState('external');
    const [customDoctorName, setCustomDoctorName] = useState('');
    
    // Optical Data
    const [od, setOd] = useState<{ sph: string; cyl: string; axis: string }>({ sph: '0.00', cyl: '0.00', axis: '0' });
    const [oi, setOi] = useState<{ sph: string; cyl: string; axis: string }>({ sph: '0.00', cyl: '0.00', axis: '0' });
    const [add, setAdd] = useState('');
    const [pd, setPd] = useState('');
    const [observations, setObservations] = useState('');
    
    // Price Data
    const [price, setPrice] = useState('');

    useEffect(() => {
        if (!isOpen) {
            // Reset logic handled in onClose/Save usually, but can be reinforced here if needed
        } else {
            setSelectedOpId('external');
            setCustomDoctorName('');
        }
    }, [isOpen]);

    const handleEyeChange = (eye: 'OD' | 'OI', field: keyof EyeData, value: string) => {
        if (eye === 'OD') {
            setOd(prev => ({ ...prev, [field]: value }));
        } else {
            setOi(prev => ({ ...prev, [field]: value }));
        }
    };

    const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Remove non-numeric characters
        const rawValue = e.target.value.replace(/[^0-9]/g, '');
        
        // Enforce max 7 digits
        if (rawValue.length > 7) return;

        // Format for display or set empty
        if (rawValue === '') {
            setPrice('');
        } else {
            setPrice(rawValue);
        }
    };

    // Helper to display formatted price
    const displayPrice = price ? `$ ${parseInt(price, 10).toLocaleString('es-CL')}` : '';

    const handleSave = () => {
        const parseVal = (val: string) => parseFloat(val) || 0;
        
        if (pd) {
            const pdVal = parseFloat(pd);
            if (isNaN(pdVal) || pdVal < 38 || pdVal > 78) {
                alert("La DP (Distancia Pupilar) debe ser un valor numérico entre 38 y 78.");
                return;
            }
        }

        const isExternal = selectedOpId === 'external';
        const opName = isExternal ? customDoctorName : ophthalmologists.find(o => o.id === selectedOpId)?.name || '';
        const opId = isExternal ? 'manual-entry' : selectedOpId;

        const newPrescription: Prescription = {
            id: `hist-rx-${Date.now()}`,
            patientName: customer.name,
            patientRUT: customer.rut,
            patientBirthDate: customer.birthDate,
            date: date,
            ophthalmologistId: opId,
            ophthalmologistName: opName || 'Externa / Anterior',
            rightEye: {
                sph: parseVal(od.sph),
                cyl: parseVal(od.cyl),
                axis: parseInt(od.axis) || 0
            },
            leftEye: {
                sph: parseVal(oi.sph),
                cyl: parseVal(oi.cyl),
                axis: parseInt(oi.axis) || 0
            },
            add: add ? parseFloat(add) : undefined,
            pdLejos: pd ? parseFloat(pd) : undefined,
            observations: observations,
            branchId: branchId,
            tenantId: tenantId,
            prescriptionType: 'eyeglasses' // Default to eyeglasses for manual history
        };

        const finalPrice = price ? parseInt(price, 10) : 0;
        
        onSave(newPrescription, finalPrice);
        onClose();
        // Reset form
        setOd({ sph: '0.00', cyl: '0.00', axis: '0' });
        setOi({ sph: '0.00', cyl: '0.00', axis: '0' });
        setAdd('');
        setPd('');
        setObservations('');
        setPrice('');
        setSelectedOpId('external');
        setCustomDoctorName('');
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Agregar Historial de Receta"
            footer={
                <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button onClick={handleSave} themeColor={themeColor}>Guardar Receta</Button>
                </div>
            }
        >
            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
                <div className="grid grid-cols-2 gap-4">
                    <DatePickerInput 
                        label="Fecha de Receta" 
                        selected={parseDateString(date)} 
                        onChange={(d) => setDate(formatDateToString(d))}
                        maxDate={new Date()}
                    />
                    <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Doctor / Origen</label>
                        <select
                            value={selectedOpId}
                            onChange={(e) => setSelectedOpId(e.target.value)}
                            className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                            style={{
                                backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                backgroundPosition: 'right 0.75rem center',
                                backgroundSize: '1.25em 1.25em',
                                backgroundRepeat: 'no-repeat',
                                '--tw-ring-color': themeColor,
                            } as any}
                        >
                            <option value="external">Otro / Externo</option>
                            {ophthalmologists.map(op => (
                                <option key={op.id} value={op.id}>{op.name}</option>
                            ))}
                        </select>
                        {selectedOpId === 'external' && (
                            <Input 
                                value={customDoctorName} 
                                onChange={e => setCustomDoctorName(e.target.value)} 
                                placeholder="Ej: Dr. Anterior o Receta Externa"
                                containerClassName="mt-2"
                            />
                        )}
                    </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-lg border">
                    <h4 className="font-semibold text-gray-700 mb-2 text-center">Ojo Derecho (OD)</h4>
                    <div className="grid grid-cols-3 gap-2">
                        <StepperInput 
                            name="od.sph" 
                            value={od.sph} 
                            onChange={(e) => handleEyeChange('OD', 'sph', e.target.value)} 
                            step={0.25} 
                            placeholder="ESF"
                            min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX}
                        />
                        <StepperInput 
                            name="od.cyl" 
                            value={od.cyl} 
                            onChange={(e) => handleEyeChange('OD', 'cyl', e.target.value)} 
                            step={0.25} 
                            placeholder="CIL"
                            min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS}
                        />
                        <StepperInput 
                            name="od.axis" 
                            value={od.axis} 
                            onChange={(e) => handleEyeChange('OD', 'axis', e.target.value)} 
                            step={1} 
                            placeholder="EJE"
                            min={0} max={180}
                        />
                    </div>
                </div>

                <div className="p-3 bg-gray-50 rounded-lg border">
                    <h4 className="font-semibold text-gray-700 mb-2 text-center">Ojo Izquierdo (OI)</h4>
                    <div className="grid grid-cols-3 gap-2">
                        <StepperInput 
                            name="oi.sph" 
                            value={oi.sph} 
                            onChange={(e) => handleEyeChange('OI', 'sph', e.target.value)} 
                            step={0.25} 
                            placeholder="ESF"
                            min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX}
                        />
                        <StepperInput 
                            name="oi.cyl" 
                            value={oi.cyl} 
                            onChange={(e) => handleEyeChange('OI', 'cyl', e.target.value)} 
                            step={0.25} 
                            placeholder="CIL"
                            min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS}
                        />
                        <StepperInput 
                            name="oi.axis" 
                            value={oi.axis} 
                            onChange={(e) => handleEyeChange('OI', 'axis', e.target.value)} 
                            step={1} 
                            placeholder="EJE"
                            min={0} max={180}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Adición (ADD)</label>
                        <StepperInput 
                            name="add" 
                            value={add} 
                            onChange={e => setAdd(e.target.value)} 
                            step={0.25} 
                            placeholder="+0.00" 
                            min={0} max={4}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">DP (Distancia Pupilar)</label>
                        <StepperInput 
                            name="pd" 
                            value={pd} 
                            onChange={e => setPd(e.target.value)} 
                            step={0.5} 
                            placeholder="mm" 
                            min={38} max={78}
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Observaciones</label>
                    <textarea 
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-sm transition bg-white hover:bg-gray-50 text-gray-900 px-3 py-2"
                        rows={2}
                        value={observations}
                        onChange={e => setObservations(e.target.value)}
                    />
                </div>

                <div className="pt-2 border-t">
                    <Input
                        label="Precio (Opcional)"
                        value={displayPrice}
                        onChange={handlePriceChange}
                        placeholder="$ 0"
                        tooltip="Si ingresa un valor, se registrará automáticamente como una venta histórica."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                        * Deje en blanco o en 0 para registrar solo la receta clínica.
                    </p>
                </div>
            </div>
        </Modal>
    );
};

export default ManualPrescriptionModal;
