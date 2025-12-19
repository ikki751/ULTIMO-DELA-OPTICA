import React, { useState, useEffect } from 'react';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';
import DatePickerInput from '../ui/DatePickerInput';
import { Customer } from '../../types';
import { parseDateString, formatDateToString, validateRUT, formatRUT, formatChileanMobile, formatChileanLandline } from '../../utils/formatter';

const emptyNewCustomer = {
    rut: '', name: '', email: '', phone: '', landline: '', birthDate: '',
    companyName: '', companyRUT: '', companyAddress: '', companyPhone: '', companyEmail: '', companyGiro: ''
};

interface NewCustomerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCustomerCreated: (newCustomer: Customer) => void;
    customers: Customer[];
    themeColor: string;
    branchId: string;
    tenantId: string;
    initialName?: string;
}

const NewCustomerModal: React.FC<NewCustomerModalProps> = ({ isOpen, onClose, onCustomerCreated, customers, themeColor, branchId, tenantId, initialName = '' }) => {
    const [newCustomerForm, setNewCustomerForm] = useState(emptyNewCustomer);
    const [rutError, setRutError] = useState('');
    const [companyRutError, setCompanyRutError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [companyEmailError, setCompanyEmailError] = useState('');
    const [isCorporate, setIsCorporate] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setNewCustomerForm({ ...emptyNewCustomer, name: initialName.replace(/[^a-zA-Z\s]/g, '') });
            setRutError('');
            setCompanyRutError('');
            setEmailError('');
            setCompanyEmailError('');
            setIsCorporate(false);
        }
    }, [isOpen, initialName]);

    const validateEmail = (email: string) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    };

    const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        if (name === 'name') {
            setNewCustomerForm(prev => ({ ...prev, name: value.replace(/[^a-zA-Z\s]/g, '') }));
        } else {
            setNewCustomerForm(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setNewCustomerForm(prev => ({ ...prev, email: value }));
        if (value && !validateEmail(value)) {
            setEmailError('Formato de correo inválido');
        } else {
            setEmailError('');
        }
    };

    const handleCompanyEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setNewCustomerForm(prev => ({ ...prev, companyEmail: value }));
        if (value && !validateEmail(value)) {
            setCompanyEmailError('Formato de correo inválido');
        } else {
            setCompanyEmailError('');
        }
    };
    
    const handleDateChange = (date: Date | null) => {
        setNewCustomerForm(prev => ({ ...prev, birthDate: formatDateToString(date) }));
    };

    const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatRUT(rawValue);
        setNewCustomerForm(p => ({ ...p, rut: formatted }));

        const cleanRut = rawValue.replace(/[^0-9kK]/g, '');
        if (cleanRut.length > 1 && !validateRUT(cleanRut)) {
            setRutError('RUT inválido.');
        } else {
            // Check for duplicates
            const exists = customers.some(c => c.rut.replace(/[.-]/g, '') === formatted.replace(/[.-]/g, ''));
            if (exists) {
                setRutError('RUT ya ingresado anteriormente');
            } else {
                setRutError('');
            }
        }
    };

    const handleCompanyRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatRUT(rawValue);
        setNewCustomerForm(p => ({ ...p, companyRUT: formatted }));

        if (rawValue.length > 1 && !validateRUT(rawValue)) {
            setCompanyRutError('RUT inválido.');
        } else {
             // Check for duplicates
             const exists = customers.some(c => c.companyRUT && c.companyRUT.replace(/[.-]/g, '') === formatted.replace(/[.-]/g, ''));
             if (exists) {
                 setCompanyRutError('RUT ya ingresado anteriormente');
             } else {
                 setCompanyRutError('');
             }
        }
    };
    
    const handleCompanyPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Only allow numbers and standard symbols for processing, limit to 13 chars
        const raw = e.target.value;
        if (raw.length > 13) return;
        
        const formatted = formatChileanLandline(raw);
        setNewCustomerForm(p => ({ ...p, companyPhone: formatted }));
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatChileanMobile(e.target.value);
        setNewCustomerForm(p => ({ ...p, phone: formatted }));
    };

    const handleLandlineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        // Only allow numbers and standard symbols for processing, limit to 13 chars
        const raw = e.target.value;
        if (raw.length > 13) return;

        const formatted = formatChileanLandline(raw);
        setNewCustomerForm(p => ({ ...p, landline: formatted }));
    };

    const handleCreateCustomer = () => {
        if (isCorporate) {
            if (!newCustomerForm.companyName || !newCustomerForm.companyRUT) {
                alert("Nombre y RUT de la empresa son obligatorios.");
                return;
            }
            if (companyRutError || companyEmailError || emailError || rutError) {
                alert("Por favor corrija los errores en el formulario antes de continuar.");
                return;
            }
            if (!validateRUT(newCustomerForm.companyRUT)) {
                setCompanyRutError('RUT de empresa inválido.');
                return;
            }
        } else {
            if (!newCustomerForm.name || !newCustomerForm.rut) {
                alert("Nombre y RUT son obligatorios.");
                return;
            }
            if (rutError || emailError) {
                alert("Por favor corrija los errores en el formulario antes de continuar.");
                return;
            }
            if (!validateRUT(newCustomerForm.rut)) {
                setRutError('RUT inválido.');
                return;
            }
        }

        const newCustomer: Customer = {
            id: `cust-${Date.now()}`,
            customerType: isCorporate ? 'corporate' : 'individual',
            name: newCustomerForm.name,
            rut: newCustomerForm.rut,
            email: newCustomerForm.email,
            phone: newCustomerForm.phone,
            landline: newCustomerForm.landline,
            companyName: isCorporate ? newCustomerForm.companyName : '',
            companyRUT: isCorporate ? newCustomerForm.companyRUT : '',
            companyAddress: isCorporate ? newCustomerForm.companyAddress : '',
            companyPhone: isCorporate ? newCustomerForm.companyPhone : '',
            companyEmail: isCorporate ? newCustomerForm.companyEmail : '',
            companyGiro: isCorporate ? newCustomerForm.companyGiro : '',
            birthDate: isCorporate ? '' : newCustomerForm.birthDate,
            lastVisit: new Date().toISOString().split('T')[0],
            prescriptions: [],
            purchaseHistory: [],
            branchId: branchId,
            tenantId: tenantId,
        };
        onCustomerCreated(newCustomer);
        onClose();
    };

    const isRutDuplicate = rutError === 'RUT ya ingresado anteriormente';
    const isCompanyRutDuplicate = companyRutError === 'RUT ya ingresado anteriormente';

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Nuevo Cliente"
            footer={
                <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button onClick={handleCreateCustomer} themeColor={themeColor} disabled={isRutDuplicate || isCompanyRutDuplicate}>Crear Cliente</Button>
                </div>
            }
        >
            <div className="flex items-center space-x-2 mb-4">
                <input
                    id="isCorporate"
                    type="checkbox"
                    checked={isCorporate}
                    onChange={(e) => setIsCorporate(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                    style={{ accentColor: themeColor }}
                />
                <label htmlFor="isCorporate" className="font-medium text-gray-700 select-none cursor-pointer">
                    Persona jurídica
                </label>
            </div>

            {isCorporate ? (
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 animate-fade-in max-h-[60vh] overflow-y-auto pr-2">
                    {/* Section Heading for Company */}
                    <div className="md:col-span-2 pt-2">
                        <h4 className="text-base font-semibold text-gray-500 uppercase tracking-wider border-b pb-2">Datos de la Empresa</h4>
                    </div>

                    {/* Company Fields */}
                    <Input name="companyName" label="Nombre Empresa" value={newCustomerForm.companyName || ''} onChange={handleFormChange} containerClassName="md:col-span-2" disabled={isCompanyRutDuplicate} />
                    <Input name="companyRUT" label="RUT Empresa" value={newCustomerForm.companyRUT || ''} onChange={handleCompanyRutChange} error={companyRutError} />
                    <Input name="companyGiro" label="Giro" value={newCustomerForm.companyGiro || ''} onChange={handleFormChange} disabled={isCompanyRutDuplicate} />
                    <Input name="companyAddress" label="Dirección Empresa" value={newCustomerForm.companyAddress || ''} onChange={handleFormChange} containerClassName="md:col-span-2" disabled={isCompanyRutDuplicate} />
                    <Input 
                        name="companyPhone" 
                        label="Teléfono Fijo Empresa" 
                        value={newCustomerForm.companyPhone || ''} 
                        onChange={handleCompanyPhoneChange} 
                        disabled={isCompanyRutDuplicate}
                        placeholder="+56 2 XXXX XXXX"
                        maxLength={13}
                    />
                    <Input 
                        name="companyEmail" 
                        label="Correo electrónico empresa" 
                        type="email" 
                        value={newCustomerForm.companyEmail || ''} 
                        onChange={handleCompanyEmailChange} 
                        disabled={isCompanyRutDuplicate}
                        error={companyEmailError}
                    />
                    
                    {/* Section Heading for Contact */}
                    <div className="md:col-span-2 pt-4">
                        <h4 className="text-base font-semibold text-gray-500 uppercase tracking-wider border-b pb-2">Datos del Contacto</h4>
                    </div>
                    
                    {/* Contact Fields */}
                    <Input name="name" label="Nombre contacto o usuario" value={newCustomerForm.name} onChange={handleFormChange} disabled={isCompanyRutDuplicate} />
                    <Input name="rut" label="RUT Contacto" value={newCustomerForm.rut} onChange={handleRutChange} error={rutError} disabled={isCompanyRutDuplicate} />
                    <Input name="phone" label="Teléfono Contacto" type="tel" value={newCustomerForm.phone} onChange={handlePhoneChange} placeholder="+56 9 XXXX XXXX" disabled={isCompanyRutDuplicate} />
                    <Input 
                        name="landline" 
                        label="Teléfono Fijo Contacto" 
                        type="tel" 
                        value={newCustomerForm.landline || ''} 
                        onChange={handleLandlineChange} 
                        placeholder="+56 2 XXXX XXXX" 
                        disabled={isCompanyRutDuplicate}
                        maxLength={13}
                    />
                    <Input 
                        name="email" 
                        label="Email Contacto" 
                        type="email" 
                        value={newCustomerForm.email} 
                        onChange={handleEmailChange} 
                        containerClassName="md:col-span-2" 
                        disabled={isCompanyRutDuplicate}
                        error={emailError}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <Input 
                        name="name" 
                        label="Nombre Completo" 
                        value={newCustomerForm.name} 
                        onChange={handleFormChange}
                        maxLength={40}
                        containerClassName="md:col-span-2"
                        disabled={isRutDuplicate}
                    />
                    <Input 
                        name="rut" 
                        label="RUT" 
                        value={newCustomerForm.rut} 
                        onChange={handleRutChange}
                        error={rutError}
                    />
                    <DatePickerInput 
                        label="Fecha de Nacimiento" 
                        selected={parseDateString(newCustomerForm.birthDate)} 
                        onChange={handleDateChange} 
                        showYearDropdown
                        showMonthDropdown
                        dropdownMode="select"
                        yearDropdownItemNumber={100}
                        scrollableYearDropdown
                        maxDate={new Date()}
                        minDate={new Date('1920-01-01')}
                        disabled={isRutDuplicate}
                    />
                    <Input 
                        name="phone" 
                        label="Teléfono Móvil" 
                        type="tel" 
                        value={newCustomerForm.phone} 
                        onChange={handlePhoneChange} 
                        placeholder="+56 9 XXXX XXXX"
                        maxLength={15}
                        disabled={isRutDuplicate}
                    />
                    <Input 
                        name="landline" 
                        label="Teléfono Fijo" 
                        type="tel" 
                        value={newCustomerForm.landline || ''} 
                        onChange={handleLandlineChange} 
                        placeholder="+56 2 XXXX XXXX" 
                        disabled={isRutDuplicate} 
                        maxLength={13}
                    />
                    <Input 
                        name="email" 
                        label="Email" 
                        type="email" 
                        value={newCustomerForm.email} 
                        onChange={handleEmailChange} 
                        containerClassName="md:col-span-2"
                        disabled={isRutDuplicate}
                        error={emailError}
                    />
                </div>
            )}
        </Modal>
    );
};

export default NewCustomerModal;