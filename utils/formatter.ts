
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';

export const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Math.round(amount));
};

/**
 * Safely parses a 'YYYY-MM-DD' string into a Date object at UTC midnight.
 * @param dateString The date string to parse.
 * @returns A Date object or null if the string is invalid.
 */
export const parseDateString = (dateString: string | null | undefined): Date | null => {
    if (!dateString) return null;
    const parts = dateString.split('-');
    if (parts.length !== 3) return null;
    // Use Date.UTC to create a date at midnight in UTC, avoiding timezone shifts.
    return new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
};

/**
 * Formats a Date object into a 'YYYY-MM-DD' string based on its UTC values.
 * @param date The date to format.
 * @returns A formatted string or an empty string if the date is null.
 */
export const formatDateToString = (date: Date | null): string => {
    if (!date) return '';
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Calculates age based on a birth date string, performing calculations in UTC.
 * @param birthDateString The birth date in 'YYYY-MM-DD' format.
 * @returns The calculated age or null.
 */
export const getAge = (birthDateString: string | undefined): number | null => {
    if (!birthDateString) return null;
    try {
        const birthDate = parseDateString(birthDateString); // This will be UTC midnight
        if (!birthDate) return null;
        
        const todayLocal = new Date();
        const todayUTC = new Date(Date.UTC(todayLocal.getUTCFullYear(), todayLocal.getUTCMonth(), todayLocal.getUTCDate()));

        let age = todayUTC.getUTCFullYear() - birthDate.getUTCFullYear();
        const m = todayUTC.getUTCMonth() - birthDate.getUTCMonth();
        if (m < 0 || (m === 0 && todayUTC.getUTCDate() < birthDate.getUTCDate())) {
            age--;
        }
        return age;
    } catch {
        return null;
    }
};

/**
 * Formats an ISO date string into a relative time string.
 * @param dateString The ISO date string.
 * @returns A formatted string like "hace 5 minutos" or "ayer".
 */
export const formatRelativeTime = (dateString: string): string => {
    try {
        const date = new Date(dateString);
        return formatDistanceToNow(date, { addSuffix: true, locale: es } as any);
    } catch (e) {
        console.error("Error formatting relative time:", e);
        return dateString;
    }
};

/**
 * Formats a phone number string into the required format for WhatsApp links (e.g., 569...).
 * @param phone The raw phone number string.
 * @returns A formatted string or null if the format is unrecognized.
 */
export const formatPhoneNumberForWhatsApp = (phone: string): string | null => {
    if (!phone) return null;
    
    // Remove all non-digit characters
    let digits = phone.replace(/[^0-9]/g, '');
    
    // Case 1: Standard Chilean mobile format "9xxxxxxxx"
    if (digits.length === 9 && digits.startsWith('9')) {
        return `56${digits}`;
    }
    
    // Case 2: Already includes country code "569xxxxxxxx"
    if (digits.length === 11 && digits.startsWith('569')) {
        return digits;
    }

    // Case 3: Common local format with extra digits (e.g., from +56 9...)
    if (digits.startsWith('569') && digits.length > 11) {
        return digits.slice(0, 11);
    }
    
    console.warn(`Could not format phone number: ${phone}`);
    return null; // Return null if format is unrecognized
};

/**
 * Validates a Chilean RUT.
 * @param rut The RUT string to validate (can contain dots and hyphen).
 * @returns True if the RUT is valid, false otherwise.
 */
export const validateRUT = (rut: string): boolean => {
    if (!rut || typeof rut !== 'string') return false;
    rut = rut.replace(/[^0-9kK]/g, '').toUpperCase();
    if (!/^[0-9]+[0-9K]{1}$/.test(rut)) return false;
    
    const rutBody = rut.slice(0, -1);
    const dv = rut.slice(-1);
    
    let sum = 0;
    let multiplier = 2;

    for (let i = rutBody.length - 1; i >= 0; i--) {
        sum += parseInt(rutBody.charAt(i), 10) * multiplier;
        multiplier = multiplier === 7 ? 2 : multiplier + 1;
    }
    
    const calculatedDv = 11 - (sum % 11);
    let expectedDv = String(calculatedDv);
    
    if (calculatedDv === 11) {
        expectedDv = '0';
    } else if (calculatedDv === 10) {
        expectedDv = 'K';
    }
    
    return dv === expectedDv;
};

/**
 * Formats a raw string into a Chilean RUT format (e.g., "12.345.678-9").
 * @param rut The raw RUT string.
 * @returns The formatted RUT string.
 */
export const formatRUT = (rut: string): string => {
    if (!rut) return '';
    let value = rut.replace(/[^0-9kK]/g, '').toUpperCase();
    if (value.length <= 1) return value;

    let body = value.slice(0, -1);
    let dv = value.slice(-1);
    
    try {
        body = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    } catch {
        return rut; // Fallback if formatting fails
    }
    return `${body}-${dv}`;
};

export const formatChileanMobile = (phone: string): string => {
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('569')) digits = digits.substring(3);
    else if (digits.startsWith('9')) digits = digits.substring(1);
    
    if(digits.length > 8) digits = digits.substring(0, 8);

    if (digits.length > 4) return `+56 9 ${digits.substring(0, 4)} ${digits.substring(4)}`;
    if (digits.length > 0) return `+56 9 ${digits}`;
    return '';
};

export const formatChileanLandline = (phone: string): string => {
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('56')) digits = digits.substring(2);

    if (digits.length > 1 && digits.length <= 9) {
        const areaCode = digits.startsWith('2') ? digits.substring(0, 1) : digits.substring(0, 2);
        const number = digits.substring(areaCode.length);
        if (number.length > 4) {
            return `+56 ${areaCode} ${number.substring(0, 4)} ${number.substring(4, 8)}`;
        }
        return `+56 ${areaCode} ${number}`;
    }
    return phone;
};

/**
 * Generates a valid EAN-13 barcode string.
 * Uses a random 12-digit base (prefix 20 for internal use) and calculates the checksum.
 */
export const generateEAN13 = (): string => {
    // 1. Generate 12 digits. 
    // "20" is a common prefix for internal/in-store codes (Variable Measure/Internal Use)
    let code = "20"; 
    
    // Generate next 10 digits randomly
    for (let i = 0; i < 10; i++) {
        code += Math.floor(Math.random() * 10);
    }

    // 2. Calculate Checksum (13th digit)
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        const digit = parseInt(code[i], 10);
        // EAN-13 weights: Odd positions (1,3,5...) -> 1, Even positions (2,4,6...) -> 3
        // Since string is 0-indexed: Even index -> weight 1, Odd index -> weight 3
        if (i % 2 === 0) {
            sum += digit * 1;
        } else {
            sum += digit * 3;
        }
    }

    const checksum = (10 - (sum % 10)) % 10;
    return code + checksum;
};
