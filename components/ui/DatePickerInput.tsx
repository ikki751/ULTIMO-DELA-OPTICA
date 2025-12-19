
import React from 'react';
import DatePicker, { registerLocale } from 'react-datepicker';
import { es } from 'date-fns/locale';
import InfoTooltip from './InfoTooltip';

registerLocale('es', es);

interface DatePickerInputProps {
  label: string;
  selected: Date | null | undefined;
  onChange: (date: Date | null, event: React.SyntheticEvent<any> | undefined) => void;
  containerClassName?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  tooltip?: string | React.ReactNode;
  showYearDropdown?: boolean;
  showMonthDropdown?: boolean;
  dropdownMode?: 'scroll' | 'select';
  yearDropdownItemNumber?: number;
  scrollableYearDropdown?: boolean;
  minDate?: Date | null;
  maxDate?: Date | null;
}

const DatePickerInput: React.FC<DatePickerInputProps> = ({ 
    label, 
    selected, 
    onChange, 
    containerClassName = '', 
    icon, 
    disabled, 
    tooltip,
    showYearDropdown,
    showMonthDropdown,
    dropdownMode,
    yearDropdownItemNumber,
    scrollableYearDropdown,
    minDate,
    maxDate,
}) => {
  return (
    <div className={containerClassName}>
      <div className="flex items-center gap-2 mb-1">
        <label className="block text-base font-medium text-gray-600">
          {label}
        </label>
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 z-10">
          <span className="text-gray-400 sm:text-base">{icon || <i className="fa-solid fa-calendar-days"></i>}</span>
        </div>
         <DatePicker
            selected={selected}
            onChange={onChange}
            locale="es"
            dateFormat="dd/MM/yyyy"
            className="pl-10" // Base styles are in index.html <style> tag
            popperPlacement="bottom-start"
            autoComplete="off"
            disabled={disabled}
            showYearDropdown={showYearDropdown}
            showMonthDropdown={showMonthDropdown}
            dropdownMode={dropdownMode}
            yearDropdownItemNumber={yearDropdownItemNumber}
            scrollableYearDropdown={scrollableYearDropdown}
            minDate={minDate}
            maxDate={maxDate}
         />
      </div>
    </div>
  );
};

export default DatePickerInput;
