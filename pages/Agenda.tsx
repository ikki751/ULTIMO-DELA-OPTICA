
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  addMonths, format, eachDayOfInterval, isSameMonth, isToday, isSameDay, 
  getDay, getYear, getMonth, subMonths, startOfMonth, endOfMonth, 
  startOfWeek, endOfWeek, isBefore, startOfToday, setYear, setMonth 
} from 'date-fns';
import { es } from 'date-fns/locale';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal, { ConfirmModal } from '../components/ui/Modal';
import Input from '../components/ui/Input';
import DatePickerInput from '../components/ui/DatePickerInput';
import { Appointment, Customer, Branch, Ophthalmologist, Schedule } from '../types';
import { parseDateString, formatDateToString, formatPhoneNumberForWhatsApp, getAge, validateRUT, formatRUT, formatChileanMobile, formatChileanLandline } from '../utils/formatter';
import { hexToRgba } from '../utils/colorUtils';


const statusColors: { [key in Appointment['status']]: string } = {
    Programada: 'bg-blue-100 text-blue-800',
    Confirmada: 'bg-green-100 text-green-800',
    Completada: 'bg-teal-100 text-teal-800', // Was previously mapped to Atendido logic in mind
    Cancelada: 'bg-red-100 text-red-800',
    'En Espera': 'bg-yellow-100 text-yellow-800',
    Atendido: 'bg-teal-100 text-teal-800',
    Suspendido: 'bg-red-200 text-red-900',
    'No presente': 'bg-gray-200 text-gray-700',
    Sobrecupo: 'bg-purple-100 text-purple-800',
};

const emptyAppointment: Omit<Appointment, 'id' | 'branchId' | 'tenantId'> = {
    customerId: '',
    patientName: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    time: '10:00',
    status: 'Programada',
    notes: '',
    prevision: ''
};

const generateTimeSlots = (startTime: string, endTime: string, duration: number): string[] => {
    const slots: string[] = [];
    if (!startTime || !endTime || !duration) return slots;

    try {
        const start = new Date(`1970-01-01T${startTime}:00`);
        const end = new Date(`1970-01-01T${endTime}:00`);

        let current = start;
        while (current < end) {
            slots.push(format(current, 'HH:mm'));
            current = new Date(current.getTime() + duration * 60000);
        }
    } catch (e) {
        console.error("Error generating time slots:", e);
        return [];
    }

    return slots;
};

// --- SCHEDULE MODAL ---
const ScheduleModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    specialist: Ophthalmologist;
    onSave: (schedule: Schedule) => void;
    themeColor: string;
}> = ({ isOpen, onClose, specialist, onSave, themeColor }) => {
    const [schedule, setSchedule] = useState<Schedule>(specialist.schedule || { days: [], startTime: '09:00', endTime: '18:00', appointmentDuration: 30 });
    const weekDays = [ { label: 'Lunes', value: 1 }, { label: 'Martes', value: 2 }, { label: 'Miércoles', value: 3 }, { label: 'Jueves', value: 4 }, { label: 'Viernes', value: 5 }, { label: 'Sábado', value: 6 }, { label: 'Domingo', value: 0 }];

    const handleDayToggle = (day: number) => {
        setSchedule(prev => ({
            ...prev,
            days: prev.days.includes(day) ? prev.days.filter(d => d !== day) : [...prev.days, day]
        }));
    };

    const handleSave = () => {
        onSave(schedule);
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Ajustar Horario de ${specialist.name}`} footer={
            <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                <Button onClick={handleSave} themeColor={themeColor}>Guardar Cambios</Button>
            </div>
        }>
            <div className="space-y-4">
                <div>
                    <label className="font-semibold text-gray-700">Días de Atención</label>
                    <div className="grid grid-cols-4 gap-2 mt-2">
                        {weekDays.map(day => (
                            <button 
                                key={day.value} 
                                onClick={() => handleDayToggle(day.value)}
                                className={`p-2 border rounded-md text-center cursor-pointer transition-colors ${schedule.days.includes(day.value) ? 'text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
                                style={schedule.days.includes(day.value) ? { backgroundColor: themeColor } : {}}
                             >
                                {day.label}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <Input label="Hora Inicio" type="time" value={schedule.startTime} onChange={e => setSchedule(p => ({...p, startTime: e.target.value}))}/>
                    <Input label="Hora Fin" type="time" value={schedule.endTime} onChange={e => setSchedule(p => ({...p, endTime: e.target.value}))}/>
                </div>
                 <div>
                    <label className="font-semibold text-gray-700">Duración de Cita (minutos)</label>
                    <select value={schedule.appointmentDuration} onChange={e => setSchedule(p => ({...p, appointmentDuration: parseInt(e.target.value, 10)}))} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3 mt-1">
                        <option value={15}>15 minutos</option>
                        <option value={20}>20 minutos</option>
                        <option value={30}>30 minutos</option>
                        <option value={45}>45 minutos</option>
                        <option value={60}>60 minutos</option>
                    </select>
                </div>
            </div>
        </Modal>
    );
}

// --- CALENDAR COMPONENT ---
const MonthlyCalendar: React.FC<{
    currentMonth: Date;
    onMonthChange: (newMonth: Date) => void;
    selectedDate: Date;
    onDayClick: (date: Date) => void;
    appointments: Appointment[];
    schedule?: Schedule;
    themeColor: string;
    fullyBookedDays: Set<string>;
    isAllSpecialistsMode: boolean;
    specialists: Ophthalmologist[];
    specialistColors: string[];
}> = ({ currentMonth, onMonthChange, selectedDate, onDayClick, appointments, schedule, themeColor, fullyBookedDays, isAllSpecialistsMode, specialists, specialistColors }) => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 }); // 0 = Sunday
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 }); // 0 = Sunday
    const days = eachDayOfInterval({ start, end });
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    
    const appointmentsByDay = useMemo(() => {
        const map = new Map<string, number>();
        appointments.forEach(appt => {
            const dateStr = appt.date;
            map.set(dateStr, (map.get(dateStr) || 0) + 1);
        });
        return map;
    }, [appointments]);

    const months = Array.from({ length: 12 }, (_, i) => format(new Date(2000, i), 'MMMM', { locale: es }));
    const currentCalYear = getYear(new Date());
    const years = Array.from({ length: 21 }, (_, i) => currentCalYear - 10 + i);

    const selectClassName = "font-bold text-xl capitalize text-gray-800 bg-gray-100 border-gray-300 rounded-md p-1 focus:ring-2 focus:ring-blue-500 appearance-none";

    return (
        <Card>
            <div className="flex justify-between items-center mb-4">
                <Button variant="ghost" onClick={() => onMonthChange(subMonths(currentMonth, 1))}>&lt;</Button>
                 <div className="flex items-center gap-2">
                    <select
                        value={getMonth(currentMonth)}
                        onChange={(e) => onMonthChange(setMonth(currentMonth, parseInt(e.target.value, 10)))}
                        className={selectClassName}
                        aria-label="Seleccionar mes"
                    >
                        {months.map((month, index) => <option key={month} value={index} className="capitalize">{month}</option>)}
                    </select>
                    <select
                        value={getYear(currentMonth)}
                        onChange={(e) => onMonthChange(setYear(currentMonth, parseInt(e.target.value, 10)))}
                        className={selectClassName}
                        aria-label="Seleccionar año"
                    >
                        {years.map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                </div>
                <Button variant="ghost" onClick={() => onMonthChange(addMonths(currentMonth, 1))}>&gt;</Button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center font-semibold text-base text-gray-600 mb-2">
                {dayNames.map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
                {days.map(day => {
                    const localDayForWeek = new Date(`${format(day, 'yyyy-MM-dd')}T00:00:00`);
                    const dayOfWeek = getDay(localDayForWeek);
                    
                    const isCurrentMonth = isSameMonth(day, currentMonth);
                    const isSel = isSameDay(day, selectedDate);
                    const isTod = isToday(day);
                    const isPast = isBefore(day, startOfToday()) && !isToday(day);
                    
                    // Logic for single view vs all view
                    const worksOnDay = !isAllSpecialistsMode && schedule?.days.includes(dayOfWeek);
                    const hasAppointments = !isAllSpecialistsMode && appointmentsByDay.has(format(day, 'yyyy-MM-dd'));
                    const isFullyBooked = !isAllSpecialistsMode && fullyBookedDays.has(format(day, 'yyyy-MM-dd'));

                    let cellClass = "h-12 flex flex-col items-center justify-start pt-1 rounded-lg text-center transition-colors relative text-lg overflow-hidden ";
                    let style = {};

                    if (isPast) {
                        cellClass += 'text-gray-400 bg-gray-100 cursor-not-allowed';
                    } else if (isSel) {
                        style = { backgroundColor: themeColor, color: 'white', fontWeight: 'bold' };
                        cellClass += ' cursor-pointer';
                    } else if (!isCurrentMonth) {
                        cellClass += 'text-gray-400';
                    } else if (isFullyBooked) {
                        cellClass += 'bg-orange-300 text-orange-900 font-bold cursor-pointer hover:bg-orange-400';
                    } else if (isTod) {
                        style = { backgroundColor: hexToRgba(themeColor, 0.15) };
                        cellClass += ' font-bold cursor-pointer text-gray-900';
                    } else if (worksOnDay) {
                        cellClass += 'bg-green-100 text-green-900 hover:bg-green-200 cursor-pointer font-bold';
                    } else {
                        cellClass += 'text-gray-800 hover:bg-gray-100 cursor-pointer';
                    }

                    return (
                        <div key={day.toString()} className={cellClass} style={style} onClick={isPast ? undefined : () => onDayClick(day)}>
                            <span className="leading-none">{format(day, 'd')}</span>
                            
                            {/* Single View Dot */}
                            {hasAppointments && isCurrentMonth && !isAllSpecialistsMode && !isFullyBooked && (
                                <div className="mt-1 w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                            )}

                            {/* All Specialists View Dots */}
                            {isAllSpecialistsMode && isCurrentMonth && (
                                <div className="flex gap-0.5 mt-1 flex-wrap justify-center max-w-full px-0.5">
                                    {specialists.map((spec, idx) => {
                                        if (spec.schedule?.days.includes(dayOfWeek)) {
                                            const color = specialistColors[idx % specialistColors.length];
                                            return (
                                                <div 
                                                    key={spec.id} 
                                                    className="w-1.5 h-1.5 rounded-full" 
                                                    style={{ backgroundColor: isSel ? 'white' : color }}
                                                    title={spec.name}
                                                />
                                            );
                                        }
                                        return null;
                                    })}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </Card>
    );
};

interface AgendaProps {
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
    lockedSpecialistId?: string; // New prop to lock view
}

const Agenda: React.FC<AgendaProps> = ({ appointments, onAddAppointment, onUpdateAppointment, onDeleteAppointment, customers, setCustomers, branch, ophthalmologists, setOphthalmologists, themeColor, lockedSpecialistId }) => {
    const specialistsWithAgenda = useMemo(() => ophthalmologists.filter(op => op.hasAgenda === true), [ophthalmologists]);

    // Define colors for specialists, starting with themeColor
    const SPECIALIST_COLORS = useMemo(() => [
        themeColor, // Index 0: Always start with the green/theme color
        '#3b82f6',  // Blue
        '#8b5cf6',  // Purple
        '#f97316',  // Orange
        '#ef4444',  // Red
        '#ec4899',  // Pink
        '#6366f1',  // Indigo
        '#14b8a6',  // Teal
    ], [themeColor]);

    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    
    // Initialize with locked ID if provided
    const [selectedSpecialistId, setSelectedSpecialistId] = useState<string | 'ALL' | null>(() => {
        if (lockedSpecialistId) return lockedSpecialistId;
        const initialSpecialists = ophthalmologists.filter(op => op.hasAgenda === true);
        return initialSpecialists.length > 0 ? initialSpecialists[0].id : null;
    });
    
    // Force selection if locked prop changes
    useEffect(() => {
        if (lockedSpecialistId) {
            setSelectedSpecialistId(lockedSpecialistId);
        }
    }, [lockedSpecialistId]);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newAppointment, setNewAppointment] = useState(emptyAppointment);
    
    const [patientForAppt, setPatientForAppt] = useState<Partial<Customer>>({});
    const [rutError, setRutError] = useState('');
    const [insuranceName, setInsuranceName] = useState('');
    const [modalError, setModalError] = useState<string | null>(null);
    const [isRutConfirmOpen, setIsRutConfirmOpen] = useState(false);

    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
    const [editingSpecialist, setEditingSpecialist] = useState<Ophthalmologist | null>(null);

    const [blockedSlots, setBlockedSlots] = useState<Record<string, boolean | string[]>>({});
    
    // New state for handling deletion confirmation
    const [deletingApptId, setDeletingApptId] = useState<string | null>(null);

    useEffect(() => {
        // Ensure valid selection if specialists change, but respect 'ALL'
        if (selectedSpecialistId === 'ALL') return;
        if (lockedSpecialistId) return; // Don't override if locked

        if (specialistsWithAgenda.length > 0 && !specialistsWithAgenda.some(op => op.id === selectedSpecialistId)) {
            setSelectedSpecialistId(specialistsWithAgenda[0].id);
        } else if (specialistsWithAgenda.length === 0) {
            setSelectedSpecialistId(null);
        }
    }, [specialistsWithAgenda, selectedSpecialistId, lockedSpecialistId]);

    const selectedSpecialist = useMemo(() => {
        if (selectedSpecialistId === 'ALL') return null;
        return ophthalmologists.find(op => op.id === selectedSpecialistId);
    }, [selectedSpecialistId, ophthalmologists]);

    const selectedSpecialistColor = useMemo(() => {
        if (selectedSpecialistId === 'ALL') return themeColor; // Default for 'ALL' header
        if (!selectedSpecialistId) return themeColor;
        const index = specialistsWithAgenda.findIndex(op => op.id === selectedSpecialistId);
        return index !== -1 ? SPECIALIST_COLORS[index % SPECIALIST_COLORS.length] : themeColor;
    }, [selectedSpecialistId, specialistsWithAgenda, SPECIALIST_COLORS, themeColor]);

    const filteredCustomers = useMemo(() => {
        const searchName = patientForAppt.name;
        if (!searchName) return [];
        return customers.filter(c => 
            c.name.toLowerCase().includes(searchName.toLowerCase()) || 
            c.rut.includes(searchName)
        ).slice(0, 5);
    }, [patientForAppt.name, customers]);

    const appointmentsByDay = useMemo(() => {
        return appointments.reduce((acc, appt) => {
            const dateStr = appt.date;
            if (!acc[dateStr]) {
                acc[dateStr] = [];
            }
            acc[dateStr].push(appt);
            return acc;
        }, {} as Record<string, Appointment[]>);
    }, [appointments]);

    const fullyBookedDays = useMemo(() => {
        const bookedDays = new Set<string>();
        if (!selectedSpecialist?.schedule || selectedSpecialistId === 'ALL') return bookedDays;

        const { startTime, endTime, appointmentDuration, days: workDays } = selectedSpecialist.schedule;
        const totalSlots = generateTimeSlots(startTime, endTime, appointmentDuration).length;
        if (totalSlots === 0) return bookedDays;

        const allRelevantDates = new Set([...Object.keys(appointmentsByDay), ...Object.keys(blockedSlots)]);

        allRelevantDates.forEach(dateStr => {
            if (blockedSlots[dateStr] === true) {
                bookedDays.add(dateStr);
                return; 
            }

            const localDate = new Date(`${dateStr}T00:00:00`);
            const dayOfWeek = getDay(localDate);

            if (workDays.includes(dayOfWeek)) {
                // Filter appointments for this specialist specifically using ID
                const appointmentsCount = (appointmentsByDay[dateStr] || []).filter(a => 
                    selectedSpecialist ? a.ophthalmologistId === selectedSpecialist.id : true
                ).length; 
                
                const individualBlocks = Array.isArray(blockedSlots[dateStr]) ? (blockedSlots[dateStr] as string[]).length : 0;
                
                if (appointmentsCount + individualBlocks >= totalSlots) {
                    bookedDays.add(dateStr);
                }
            }
        });

        return bookedDays;
    }, [appointmentsByDay, selectedSpecialist, blockedSlots, selectedSpecialistId]);

    const timeSlotsForSelectedDay = useMemo(() => {
        if (!selectedSpecialist?.schedule) return [];

        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const blocksForDay = blockedSlots[formattedDate];
        
        const localSelectedDate = new Date(`${formattedDate}T00:00:00`);
        const dayOfWeek = getDay(localSelectedDate);
        if (!selectedSpecialist.schedule.days.includes(dayOfWeek)) {
            return [];
        }

        const { startTime, endTime, appointmentDuration } = selectedSpecialist.schedule;
        const slots = generateTimeSlots(startTime, endTime, appointmentDuration);
        
        // Filter appointments for this specific specialist on this day using ID
        const appointmentsOnDate = (appointmentsByDay[format(selectedDate, 'yyyy-MM-dd')] || [])
            .filter(a => selectedSpecialist && a.ophthalmologistId === selectedSpecialist.id);

        // Check if the selected date is today to block past times
        const now = new Date();
        const isTodaySelected = isSameDay(selectedDate, now);
        const currentTimeString = format(now, 'HH:mm');

        return slots.map(time => {
            const existingAppointment = appointmentsOnDate.find(a => a.time === time);
            const isBlocked = Array.isArray(blocksForDay) && blocksForDay.includes(time);
            
            // A slot is passed if it's today and the time is less than current time
            const isPast = isTodaySelected && time < currentTimeString;

            return {
                time,
                isTaken: !!existingAppointment,
                isBlocked,
                isPast,
                appointment: existingAppointment || null,
            };
        });
    }, [selectedDate, selectedSpecialist, appointmentsByDay, blockedSlots]);

    const hasScheduleOnSelectedDate = useMemo(() => {
        if (!selectedSpecialist?.schedule) return false;
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const localSelectedDate = new Date(`${formattedDate}T00:00:00`);
        const dayOfWeek = getDay(localSelectedDate);
        return selectedSpecialist.schedule.days.includes(dayOfWeek);
    }, [selectedDate, selectedSpecialist]);

    // --- LOGIC FOR 'ALL' MODE ---
    const specialistsOnSelectedDate = useMemo(() => {
        if (selectedSpecialistId !== 'ALL') return [];
        
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const localSelectedDate = new Date(`${formattedDate}T00:00:00`);
        const dayOfWeek = getDay(localSelectedDate);

        return specialistsWithAgenda.filter(spec => spec.schedule?.days.includes(dayOfWeek));
    }, [selectedSpecialistId, selectedDate, specialistsWithAgenda]);

    const getSlotsForSpecialist = (spec: Ophthalmologist) => {
        if (!spec.schedule) return [];
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const { startTime, endTime, appointmentDuration } = spec.schedule;
        const slots = generateTimeSlots(startTime, endTime, appointmentDuration);
        const appointmentsOnDate = appointmentsByDay[formattedDate] || [];

        // Determine if slot is passed
        const now = new Date();
        const isTodaySelected = isSameDay(selectedDate, now);
        const currentTimeString = format(now, 'HH:mm');

        return slots.map(time => {
            // Strictly match by specialist ID
            const existingAppointment = appointmentsOnDate.find(a => a.time === time && a.ophthalmologistId === spec.id); 
            const isPast = isTodaySelected && time < currentTimeString;

            return {
                time,
                isTaken: !!existingAppointment,
                isPast,
                appointment: existingAppointment || null
            };
        });
    };


    const handleOpenModal = (dateForAppointment: Date, time?: string) => {
        setNewAppointment({ ...emptyAppointment, date: format(dateForAppointment, 'yyyy-MM-dd'), time: time || '10:00' });
        setPatientForAppt({});
        setRutError('');
        setInsuranceName('');
        setModalError(null);
        setIsModalOpen(true);
    };
    
    const handleDayClick = (day: Date) => {
        const isPast = isBefore(day, startOfToday()) && !isToday(day);
        if (isPast) return;

        setSelectedDate(day);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setNewAppointment(prev => ({ ...prev, [name]: value }));
    };

    const handleDateChange = (date: Date | null) => {
        handleInputChange({ target: { name: 'date', value: date ? format(date, 'yyyy-MM-dd') : '' } } as any);
    };

    const handleRutChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatRUT(rawValue);
        
        // 1. Try to find the customer in the database
        const cleanInputRut = rawValue.replace(/[^0-9kK]/g, '').toLowerCase();
        const existingCustomer = customers.find(c => c.rut.replace(/[^0-9kK]/g, '').toLowerCase() === cleanInputRut);

        if (existingCustomer) {
            // Found: Populate fields with existing customer data
            setPatientForAppt({
                id: existingCustomer.id,
                name: existingCustomer.name,
                rut: existingCustomer.rut,
                phone: existingCustomer.phone,
                landline: existingCustomer.landline,
                email: existingCustomer.email,
                birthDate: existingCustomer.birthDate
            });
            setRutError(''); // Clear errors as it's a valid existing customer
        } else {
            // Not found: Update RUT, clear ID to ensure system knows it's a new entry/unlinked
            setPatientForAppt(prev => ({ 
                ...prev, 
                rut: formatted,
                id: undefined,
            }));

            // Validate format structure
            const cleanRut = rawValue.replace(/[^0-9kK]/g, '');
            if (cleanRut.length > 1 && !validateRUT(cleanRut)) {
                setRutError('RUT inválido.');
            } else {
                setRutError('');
            }
        }
    };

    const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatChileanMobile(e.target.value);
        setPatientForAppt(p => ({ ...p, phone: formatted }));
    };

    const handleLandlineChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const formatted = formatChileanLandline(e.target.value);
        setPatientForAppt(p => ({ ...p, landline: formatted }));
    };
    
    const handlePrevisionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        setNewAppointment(prev => ({ ...prev, prevision: value }));
        if (value !== 'Isapre' && value !== 'Seguro') {
            setInsuranceName('');
        }
    };

    const executeAppointmentSave = () => {
        let customerId = patientForAppt.id;
        
        if (!customerId) {
            // Re-check duplicate RUT if provided (for the non-confirm path)
            if (patientForAppt.rut) {
                const existingCustomer = customers.find(c => c.rut.replace(/[.-]/g, '') === patientForAppt.rut!.replace(/[.-]/g, ''));
                if (existingCustomer) {
                     setModalError("Un cliente con este RUT ya existe. Por favor, búsquelo y selecciónelo de la lista.");
                     return;
                }
            }

            if (!branch) {
                setModalError("Error: No se ha seleccionado una sucursal.");
                return;
            }
            
            // If no RUT provided, generate a temporary one to satisfy data model
            const finalRut = patientForAppt.rut || `S/R-${Date.now().toString().slice(-6)}`;

            const newCustomer: Customer = {
                id: `cust-${Date.now()}`,
                customerType: 'individual',
                rut: finalRut,
                name: patientForAppt.name!,
                phone: patientForAppt.phone || '',
                landline: patientForAppt.landline || '',
                email: patientForAppt.email || '',
                birthDate: patientForAppt.birthDate || '',
                lastVisit: formatDateToString(new Date()),
                prescriptions: [],
                purchaseHistory: [],
                branchId: branch.id,
                tenantId: branch.tenantId,
            };
            
            setCustomers(prev => [newCustomer, ...prev]); 
            customerId = newCustomer.id;
        }

        let finalPrevision = newAppointment.prevision;
        if ((newAppointment.prevision === 'Isapre' || newAppointment.prevision === 'Seguro') && insuranceName.trim()) {
            finalPrevision = `${newAppointment.prevision}: ${insuranceName.trim()}`;
        }
        
        const finalAppointment = {
            ...newAppointment,
            customerId: customerId,
            patientName: patientForAppt.name!,
            prevision: finalPrevision,
            ophthalmologistId: selectedSpecialist?.id,
            ophthalmologistName: selectedSpecialist?.name,
        };
        
        onAddAppointment(finalAppointment);
        setIsModalOpen(false);
    };

    const handleAddAppointment = () => {
        setModalError(null);

        // 1. Validate Name
        if (!patientForAppt.name) {
            setModalError("El nombre del paciente es obligatorio.");
            return;
        }

        // 2. Validate Date and Time
        if (!newAppointment.date || !newAppointment.time) {
            setModalError("Fecha y hora de la cita son obligatorias.");
            return;
        }

        // 3. Validate Phones (At least one)
        if (!patientForAppt.phone && !patientForAppt.landline) {
            setModalError("Debe ingresar al menos un teléfono de contacto (Móvil o Fijo).");
            return;
        }

        // 4. Validate RUT (Only if provided)
        if (patientForAppt.rut && !validateRUT(patientForAppt.rut)) {
            setRutError('RUT inválido.');
            setModalError('El RUT ingresado no es válido.');
            return;
        }

        // 5. Warning if no RUT is provided
        if (!patientForAppt.rut) {
            setIsRutConfirmOpen(true);
            return;
        }
        
        executeAppointmentSave();
    };
    
    const handleStatusChange = (id: string, status: Appointment['status'] | 'Eliminar') => {
        const appointment = appointments.find(a => a.id === id);
        if (!appointment) return;

        if (status === 'Eliminar') {
            setDeletingApptId(id);
        } else {
            onUpdateAppointment({ ...appointment, status });
        }
    };
    
    const handleSendWhatsAppReminder = (appointment: Appointment) => {
        const customer = customers.find(c => c.id === appointment.customerId);
        if (!customer || !customer.phone) {
            alert(`El cliente no tiene un número de teléfono registrado.`);
            return;
        }
        
        const formattedPhone = formatPhoneNumberForWhatsApp(customer.phone);
        if (!formattedPhone) {
            alert(`El número de teléfono "${customer.phone}" no es válido.`);
            return;
        }

        const appointmentDate = new Date(appointment.date).toLocaleDateString('es-CL', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
        const message = `¡Hola ${customer.name}! 👋 Te recordamos tu cita en Bono Ópticas.\n\n🗓️ Fecha: ${appointmentDate}\n⏰ Hora: ${appointment.time} hrs.\n📍 Sucursal: ${branch?.name || 'Nuestra sucursal'}\n\n¡Te esperamos!`;
        const encodedMessage = encodeURIComponent(message);
        window.open(`https://wa.me/${formattedPhone}?text=${encodedMessage}`, '_blank');
    };
    
    const handleSaveSchedule = (schedule: Schedule) => {
        if (!editingSpecialist) return;
        setOphthalmologists(prev => prev.map(op => op.id === editingSpecialist.id ? {...op, schedule} : op));
    };

    const handleToggleDayBlock = (e: React.ChangeEvent<HTMLInputElement>) => {
        const isBlocked = e.target.checked;
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        setBlockedSlots(prev => {
            const newBlocks = { ...prev };
            if (isBlocked) {
                newBlocks[formattedDate] = true;
            } else {
                if (newBlocks[formattedDate] === true) {
                    delete newBlocks[formattedDate];
                }
            }
            return newBlocks;
        });
    };

    const handleToggleSlotBlock = (time: string, isNowBlocked: boolean, e: React.MouseEvent | React.ChangeEvent) => {
        e.stopPropagation();
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        setBlockedSlots(prev => {
            const newBlocks = { ...prev };
            const currentBlocks = newBlocks[formattedDate];
            let newBlocksForDay: string[] = [];

            if (Array.isArray(currentBlocks)) {
                newBlocksForDay = [...currentBlocks];
            }

            if (isNowBlocked) {
                if (!newBlocksForDay.includes(time)) newBlocksForDay.push(time);
            } else {
                newBlocksForDay = newBlocksForDay.filter(t => t !== time);
            }
            
            if (newBlocksForDay.length === 0) {
                delete newBlocks[formattedDate];
            } else {
                newBlocks[formattedDate] = newBlocksForDay;
            }

            return newBlocks;
        });
    };
    
    const formattedDate = format(selectedDate, 'yyyy-MM-dd');
    const blocksForDay = blockedSlots[formattedDate];
    const isDayFullyBlocked = blocksForDay === true;

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Card title="Especialistas">
                        <div className="divide-y divide-gray-200">
                            {/* "All Specialists" Button - Hide if locked */}
                            {!lockedSpecialistId && (
                                <div 
                                    onClick={() => setSelectedSpecialistId('ALL')}
                                    className={`p-3 flex justify-between items-center transition-colors duration-200 cursor-pointer font-bold`}
                                    style={selectedSpecialistId === 'ALL'
                                        ? { backgroundColor: '#4f46e5', color: 'white' } // Indigo-600
                                        : { backgroundColor: '#eef2ff', color: '#4f46e5', borderLeft: `4px solid #4f46e5` }
                                    }
                                >
                                    <span>Todos los Especialistas</span>
                                    <i className="fa-solid fa-users"></i>
                                </div>
                            )}

                            {specialistsWithAgenda.length > 0 ? specialistsWithAgenda.map((op, index) => {
                                // If locked, only show the locked specialist
                                if (lockedSpecialistId && op.id !== lockedSpecialistId) return null;

                                const isSelected = selectedSpecialistId === op.id;
                                const itemColor = SPECIALIST_COLORS[index % SPECIALIST_COLORS.length];
                                
                                return (
                                <div 
                                    key={op.id} 
                                    onClick={() => !lockedSpecialistId && setSelectedSpecialistId(op.id)} 
                                    className={`p-3 flex justify-between items-center transition-colors duration-200 ${lockedSpecialistId ? '' : 'cursor-pointer'}`} 
                                    style={isSelected 
                                        ? { backgroundColor: itemColor, color: 'white' } 
                                        : { 
                                            backgroundColor: hexToRgba(itemColor, 0.1), 
                                            color: itemColor,
                                            borderLeft: `4px solid ${itemColor}` 
                                          }
                                    }
                                >
                                    <div>
                                        <p className="font-bold text-lg">{op.name}</p>
                                        <p className={`text-sm ${isSelected ? 'text-white/80' : 'opacity-80'}`}>{op.specialty}</p>
                                    </div>
                                    <Button size="sm" variant="ghost" className={`!p-2 ${isSelected ? '!text-white hover:!bg-white/20' : 'hover:bg-black/10'}`} style={!isSelected ? {color: itemColor} : {}} onClick={(e) => { e.stopPropagation(); setEditingSpecialist(op); setIsScheduleModalOpen(true); }} title="Ajustar horario">
                                        <i className="fa-solid fa-sliders"></i>
                                    </Button>
                                </div>
                                )
                            }) : (
                                <p className="text-center text-gray-500 py-4">No hay especialistas con agenda activa.</p>
                            )}
                        </div>
                    </Card>
                </div>
                
                <div className="lg:col-span-2 flex flex-col gap-6">
                    <MonthlyCalendar 
                        currentMonth={currentMonth}
                        onMonthChange={setCurrentMonth}
                        selectedDate={selectedDate}
                        onDayClick={handleDayClick}
                        appointments={appointments}
                        schedule={selectedSpecialist?.schedule}
                        themeColor={selectedSpecialistColor}
                        fullyBookedDays={fullyBookedDays}
                        isAllSpecialistsMode={selectedSpecialistId === 'ALL'}
                        specialists={specialistsWithAgenda}
                        specialistColors={SPECIALIST_COLORS}
                    />
                    
                    {/* --- AGGREGATE VIEW (ALL) --- */}
                    {selectedSpecialistId === 'ALL' ? (
                        <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                            <h3 className="text-xl font-bold text-gray-800 border-b pb-2 mb-4">
                                Atenciones del {format(selectedDate, 'PPP', { locale: es })}
                            </h3>
                            {specialistsOnSelectedDate.length > 0 ? specialistsOnSelectedDate.map((spec, index) => {
                                const slots = getSlotsForSpecialist(spec);
                                const specColor = SPECIALIST_COLORS[index % SPECIALIST_COLORS.length];
                                
                                return (
                                    <Card key={spec.id} className="!p-0 border-l-4" style={{ borderLeftColor: specColor }}>
                                        <div className="p-3 bg-gray-50 border-b flex justify-between items-center">
                                            <div>
                                                <h4 className="font-bold text-gray-800 text-lg">{spec.name}</h4>
                                                <p className="text-xs text-gray-500">{spec.specialty}</p>
                                            </div>
                                            <span className="text-xs font-semibold px-2 py-1 bg-white rounded border border-gray-200">
                                                {spec.schedule?.startTime} - {spec.schedule?.endTime}
                                            </span>
                                        </div>
                                        <div className="p-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                                            {slots.map(slot => (
                                                <div 
                                                    key={slot.time} 
                                                    className={`p-2 text-center rounded text-sm font-semibold border ${
                                                        slot.isTaken 
                                                            ? 'bg-blue-50 border-blue-200 text-blue-800' 
                                                            : slot.isPast 
                                                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed border-gray-200' 
                                                                : 'bg-white border-gray-200 text-gray-500'
                                                    }`}
                                                >
                                                    <div className="text-xs">{slot.time}</div>
                                                    <div className="text-[10px] truncate">
                                                        {slot.isTaken ? slot.appointment?.patientName || 'Ocupado' : slot.isPast ? 'Pasado' : 'Disponible'}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </Card>
                                );
                            }) : (
                                <div className="text-center py-10 bg-gray-50 rounded-lg text-gray-500">
                                    <i className="fa-solid fa-calendar-xmark text-4xl mb-3 text-gray-300"></i>
                                    <p>Ningún especialista atiende este día.</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        // --- SINGLE SPECIALIST INTERACTIVE VIEW ---
                        <Card title={`Citas para el ${format(selectedDate, 'PPP', { locale: es })}`}>
                            <div className="flex items-center space-x-2 mb-4 p-2 bg-gray-100 rounded-md">
                                <input
                                    id="block-day"
                                    type="checkbox"
                                    checked={isDayFullyBlocked}
                                    onChange={handleToggleDayBlock}
                                    className="h-4 w-4 rounded border-gray-300"
                                    style={{ accentColor: selectedSpecialistColor }}
                                    disabled={!selectedSpecialist || !hasScheduleOnSelectedDate}
                                />
                                <label htmlFor="block-day" className={`font-medium select-none ${(!selectedSpecialist || !hasScheduleOnSelectedDate) ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 cursor-pointer'}`}>
                                    Bloquear día completo
                                </label>
                            </div>
                            <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                            {isDayFullyBlocked ? (
                                <div className="text-center py-10 bg-red-50 text-red-700 font-semibold rounded-lg">
                                    <i className="fa-solid fa-ban mr-2"></i>
                                    Día completo bloqueado
                                </div>
                            ) : timeSlotsForSelectedDay.length > 0 ? timeSlotsForSelectedDay.map(slot => {
                                const customer = slot.appointment ? customers.find(c => c.id === slot.appointment!.customerId) : null;
                                const age = customer ? getAge(customer.birthDate) : null;
                                return (
                                    <div key={slot.time}>
                                        {slot.isTaken ? (
                                            slot.appointment?.id === deletingApptId ? (
                                                <div className="bg-red-50 p-4 rounded-lg border border-red-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in">
                                                    <div className="flex items-center gap-3">
                                                        <div className="p-2 bg-white rounded-full text-red-500">
                                                            <i className="fa-solid fa-trash-can text-xl"></i>
                                                        </div>
                                                        <div>
                                                            <p className="font-bold text-red-800">¿Desea eliminar esta cita?</p>
                                                            <p className="text-sm text-red-600">{slot.time} - {slot.appointment?.patientName}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2 w-full sm:w-auto">
                                                        <Button 
                                                            size="sm" 
                                                            variant="secondary" 
                                                            onClick={() => setDeletingApptId(null)}
                                                            className="flex-1 sm:flex-none justify-center"
                                                        >
                                                            No
                                                        </Button>
                                                        <Button 
                                                            size="sm" 
                                                            variant="danger" 
                                                            onClick={() => { onDeleteAppointment(slot.appointment!.id); setDeletingApptId(null); }}
                                                            className="flex-1 sm:flex-none justify-center"
                                                        >
                                                            Sí
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm transition-shadow hover:shadow-md">
                                                    <div className="flex justify-between items-start gap-4">
                                                        <div className="flex items-start gap-4 flex-grow">
                                                            <div className="flex-shrink-0 w-20 text-center">
                                                                <p className="text-xl font-bold text-gray-800">{slot.time}</p>
                                                                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusColors[slot.appointment!.status]}`}>{slot.appointment!.status}</span>
                                                            </div>
                                                            <div className="flex-grow">
                                                                <p className="font-bold text-lg text-gray-900">{slot.appointment?.patientName}</p>
                                                                <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-gray-600">
                                                                    <p><strong className="font-medium text-gray-500">RUT:</strong> {customer?.rut || 'N/A'}</p>
                                                                    <p><strong className="font-medium text-gray-500">Edad:</strong> {age ? `${age} años` : 'N/A'}</p>
                                                                    <p><strong className="font-medium text-gray-500">Tel:</strong> {customer?.phone || 'N/A'}</p>
                                                                    <p><strong className="font-medium text-gray-500">Previsión:</strong> {slot.appointment?.prevision || 'N/A'}</p>
                                                                </div>
                                                                {slot.appointment?.notes && <p className="mt-2 text-sm text-gray-500 italic"><strong className="font-medium not-italic">Notas:</strong> {slot.appointment.notes}</p>}
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col items-end gap-2 flex-shrink-0 w-44">
                                                            <select 
                                                                onChange={(e) => handleStatusChange(slot.appointment!.id, e.target.value as Appointment['status'] | 'Eliminar')}
                                                                className={`w-full px-3 py-1.5 rounded-md text-sm font-semibold border border-gray-300 focus:ring-2 focus:ring-offset-1 focus:outline-none transition-colors bg-gray-100 hover:bg-gray-200 text-gray-900`}
                                                                value="" // Always reset to prompt selection
                                                            >
                                                                <option value="" disabled>Situación de Contacto</option>
                                                                <option value="Confirmada">Confirmado</option>
                                                                <option value="En Espera">En Espera</option>
                                                                <option value="Atendido">Atendido</option>
                                                                <option value="Suspendido">Suspendido</option>
                                                                <option value="No presente">No presente</option>
                                                                <option value="Sobrecupo">Sobrecupo</option>
                                                                <option value="Eliminar" className="text-red-600 font-bold">Eliminar</option>
                                                            </select>
                                                            <Button size="sm" variant="ghost" className="bg-green-100 !text-green-700 hover:!bg-green-200 w-full" onClick={() => handleSendWhatsAppReminder(slot.appointment!)}><i className="fab fa-whatsapp mr-2"></i>Recordar</Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )
                                        ) : slot.isBlocked ? (
                                            <div className="p-4 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-between bg-gray-100">
                                                <div className="flex items-center gap-4">
                                                    <input
                                                        type="checkbox"
                                                        checked={true}
                                                        onChange={(e) => handleToggleSlotBlock(slot.time, e.target.checked, e)}
                                                        className="h-4 w-4 rounded border-gray-300"
                                                        style={{ accentColor: selectedSpecialistColor }}
                                                        aria-label={`Desbloquear hora ${slot.time}`}
                                                    />
                                                    <p className="text-xl font-bold text-gray-400 line-through">{slot.time}</p>
                                                    <p className="font-semibold text-red-600">Bloqueado</p>
                                                </div>
                                            </div>
                                        ) : slot.isPast ? (
                                            <div className="p-4 rounded-lg border border-gray-200 flex items-center justify-between bg-gray-50 opacity-60">
                                                <div className="flex items-center gap-4">
                                                    <div className="h-4 w-4 rounded border-gray-300 bg-gray-200"></div>
                                                    <p className="text-xl font-bold text-gray-400">{slot.time}</p>
                                                    <p className="font-semibold text-gray-500">Tiempo Pasado</p>
                                                </div>
                                                <Button size="sm" variant="secondary" className="pointer-events-none opacity-50"><i className="fa-solid fa-clock mr-2"></i>Pasado</Button>
                                            </div>
                                        ) : (
                                            <div onClick={() => handleOpenModal(selectedDate, slot.time)} className="p-4 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-between cursor-pointer hover:border-green-500 hover:bg-green-50 transition-colors">
                                                <div className="flex items-center gap-4">
                                                    <input
                                                        type="checkbox"
                                                        checked={false}
                                                        onChange={(e) => handleToggleSlotBlock(slot.time, e.target.checked, e)}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="h-4 w-4 rounded border-gray-300"
                                                        style={{ accentColor: selectedSpecialistColor }}
                                                        aria-label={`Bloquear hora ${slot.time}`}
                                                    />
                                                    <p className="text-xl font-bold text-gray-400">{slot.time}</p>
                                                    <p className="font-semibold text-green-700">Disponible</p>
                                                </div>
                                                <Button size="sm" themeColor={selectedSpecialistColor} className="pointer-events-none"><i className="fa-solid fa-plus mr-2"></i>Agendar</Button>
                                            </div>
                                        )}
                                    </div>
                            );
                            }) : (
                                    <p className="text-center text-gray-500 py-10">
                                        {selectedSpecialist?.schedule ? 'El especialista no atiende este día.' : 'Seleccione un especialista para ver su horario.'}
                                    </p>
                            )}
                            </div>
                        </Card>
                    )}
                </div>
            </div>

            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Agendar Cita" footer={
                 <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                    <Button onClick={handleAddAppointment} themeColor={selectedSpecialistColor}>Agendar Cita</Button>
                </div>
            }>
                <div className="space-y-4">
                    {modalError && (
                        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-r shadow-sm flex items-start gap-3 animate-fade-in">
                            <i className="fa-solid fa-circle-exclamation mt-1"></i>
                            <div>
                                <p className="font-bold">Atención</p>
                                <p className="text-sm">{modalError}</p>
                            </div>
                        </div>
                    )}
                    <h3 className="text-lg font-semibold text-gray-800 border-b pb-2">Datos del Paciente</h3>
                    <div className="relative">
                        <Input
                            label={patientForAppt.id ? "Cliente Seleccionado" : "Buscar o Ingresar Nombre del Cliente"}
                            value={patientForAppt.name || ''}
                            onChange={(e) => setPatientForAppt(p => ({...p, name: e.target.value.replace(/[^a-zA-Z\s]/g, '') }))}
                            disabled={!!patientForAppt.id}
                            placeholder="Buscar por nombre o RUT..."
                            maxLength={40}
                        />
                        {patientForAppt.id && (
                            <Button variant="ghost" size="sm" className="!absolute right-1 top-7" onClick={() => setPatientForAppt({})}>
                                Cambiar
                            </Button>
                        )}
                        {patientForAppt.name && !patientForAppt.id && filteredCustomers.length > 0 && (
                            <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-md mt-1 shadow-lg max-h-40 overflow-y-auto">
                                {filteredCustomers.map(c => <li key={c.id} onClick={() => { setPatientForAppt(c); setRutError(''); }} className="p-2 hover:bg-blue-50 cursor-pointer">{c.name} ({c.rut})</li>)}
                            </ul>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <Input label="RUT (Opcional)" value={patientForAppt.rut || ''} onChange={handleRutChange} disabled={!!patientForAppt.id} error={rutError} />
                        <Input label="Teléfono Móvil" type="text" value={patientForAppt.phone || ''} onChange={handlePhoneChange} disabled={!!patientForAppt.id} placeholder="+56 9 XXXX XXXX" maxLength={15} />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Teléfono Fijo" type="text" value={patientForAppt.landline || ''} onChange={handleLandlineChange} disabled={!!patientForAppt.id} placeholder="+56 X XXXX XXXX"/>
                        <DatePickerInput
                            label="Fecha de Nacimiento"
                            selected={parseDateString(patientForAppt.birthDate)}
                            onChange={date => setPatientForAppt(p => ({ ...p, birthDate: date ? format(date, 'yyyy-MM-dd') : '' }))}
                            disabled={!!patientForAppt.id}
                            showYearDropdown
                            showMonthDropdown
                            dropdownMode="select"
                            yearDropdownItemNumber={100}
                            scrollableYearDropdown
                            maxDate={new Date()}
                            minDate={new Date('1920-01-01')}
                        />
                    </div>
                    
                     <h3 className="text-lg font-semibold text-gray-800 border-b pb-2 pt-4">Detalles de la Cita</h3>

                    <div className="grid grid-cols-2 gap-4">
                        <DatePickerInput label="Fecha de la Cita" selected={parseDateString(newAppointment.date)} onChange={handleDateChange} />
                        <Input label="Hora de la Cita" type="time" name="time" value={newAppointment.time} onChange={handleInputChange} />
                    </div>
                     <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Previsión</label>
                        <select name="prevision" value={newAppointment.prevision} onChange={handlePrevisionChange} className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3">
                            <option value="">Seleccione...</option>
                            <option value="Fonasa">Fonasa</option>
                            <option value="Particular">Particular</option>
                            <option value="Seguro">Seguro</option>
                            <option value="Isapre">Isapre</option>
                        </select>
                    </div>
                    {(newAppointment.prevision === 'Isapre' || newAppointment.prevision === 'Seguro') && (
                        <Input
                            label={newAppointment.prevision === 'Isapre' ? "Nombre de la Isapre" : "Nombre del Seguro"}
                            value={insuranceName}
                            onChange={e => setInsuranceName(e.target.value)}
                            placeholder={newAppointment.prevision === 'Isapre' ? "Ej: Cruz Blanca, Consalud..." : "Ej: Metlife, Bice Vida..."}
                            containerClassName="animate-fade-in"
                        />
                    )}
                    <div>
                        <label className="block text-base font-medium text-gray-600 mb-1">Notas (Opcional)</label>
                        <textarea name="notes" value={newAppointment.notes} onChange={handleInputChange} rows={3} className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3" placeholder="Ej: Control anual, primera consulta, etc." ></textarea>
                    </div>
                </div>
            </Modal>
            
            <Modal 
                isOpen={isRutConfirmOpen}
                onClose={() => setIsRutConfirmOpen(false)}
                title="Falta Ingresar RUT"
                icon={<i className="fa-solid fa-triangle-exclamation text-yellow-600"></i>}
                iconBgClass="bg-yellow-100"
                footer={
                    <div className="flex justify-end w-full">
                        <Button 
                            onClick={() => {
                                setIsRutConfirmOpen(false);
                                executeAppointmentSave();
                            }} 
                            themeColor={selectedSpecialistColor}
                        >
                            Aceptar
                        </Button>
                    </div>
                }
            >
                <p className="text-base text-gray-600">El RUT será solicitado el día de la atención.</p>
            </Modal>

            {isScheduleModalOpen && editingSpecialist && (
                <ScheduleModal isOpen={isScheduleModalOpen} onClose={() => setIsScheduleModalOpen(false)} specialist={editingSpecialist} onSave={handleSaveSchedule} themeColor={themeColor} />
            )}
        </>
    );
};

export default Agenda;
