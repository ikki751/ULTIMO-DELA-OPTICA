
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
// Fix: Corrected import for LensFilters from its new location.
import { Prescription, CartItem, AIAnalysis, Product, Customer, InventoryProduct, PaymentMethod, Sale, Ophthalmologist, EyeData, Branch, ProductSource, StockLensDetails, PriceMatrix, PriceTier, CombinedPriceTier, Supplier, Quote, User, ContactLensDetails, Promotion } from '../types';
import type { LensFilters } from './inventory/types';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { analyzePrescriptionWithGemini, extractPrescriptionFromImage } from '../services/geminiService';
import { formatCurrency, parseDateString, formatDateToString } from '../utils/formatter';
import DatePickerInput from '../components/ui/DatePickerInput';
import QrScanner from '../components/ui/QrScanner';
import { transpose, calculateMeridianPowers, prenticePrism, sphericalEquivalent, vertexConversion, validateAllPrescriptionValues, checkLensCompatibility, DEFAULTS, isValidNumber } from '../utils/opticalCalculations';
import { generateQuotePdf } from '../utils/quoteGenerator';
import ImageViewerModal from '../components/ui/ImageViewerModal';
import InfoTooltip from '../components/ui/InfoTooltip';
import StepperInput from '../components/ui/StepperInput';
import { INITIAL_FILTER_OPTIONS, SPHERE_VALUES, CYLINDER_VALUES } from './inventory/constants';
import type { InventoryData, ColorInfo, CellData, GridData, ContactLensFilters } from './inventory/types';
import LensRecommender from '../components/pos/LensRecommender';
import { generateTicketHtml } from '../utils/ticketGenerator';
import { printHtml } from '../utils/print';
import CrystalDefinition from '../components/inventory/CrystalDefinition';
import NewCustomerModal from '../components/modals/NewCustomerModal';
import JsBarcode from 'jsbarcode';

const POS_FORM_KEY = 'pos_draft_form';
const POS_CART_KEY = 'pos_draft_cart';

const getAge = (birthDateString: string | undefined): number | null => {
    if (!birthDateString) return null;
    try {
        const birthDate = parseDateString(birthDateString);
        if (!birthDate) return null;
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    } catch {
        return null;
    }
};

const emptyStockLensDetails: StockLensDetails = {
    material: 'Organico',
    foco: 'Monofocal',
    tratamientos: [],
    color: 'Blanco',
    diametro: '',
    fotocromatico: 'Sin Fotocromático',
    indiceRefraccion: '',
    adicion: '0',
};

const emptyContactLensDetails: ContactLensDetails = {
    foco: 'Monofocal',
    material: 'Blando',
    marca: 'HK',
    color: 'Sin color',
};


const createInitialState = (prescription?: Prescription | null) => {
    const eyeDataToString = (eye: EyeData | undefined) => ({
        sph: String(eye?.sph ?? ''),
        cyl: String(eye?.cyl ?? ''),
        axis: String(eye?.axis ?? ''),
    });

    if (prescription) {
        return {
            patientRUT: prescription.patientRUT,
            patientName: prescription.patientName,
            patientBirthDate: prescription.patientBirthDate || '',
            ophthalmologistId: prescription.ophthalmologistId,
            prescriptionDate: prescription.date,
            prescriptionTime: prescription.time || new Date().toTimeString().slice(0, 5),
            lejosOD: eyeDataToString(prescription.rightEye),
            lejosOI: eyeDataToString(prescription.leftEye),
            cercaOD: { sph: '', cyl: '', axis: '' },
            cercaOI: { sph: '', cyl: '', axis: '' },
            add: String(prescription.add ?? ''),
            add_int: String(prescription.add_int ?? ''),
            pdLejos: String(prescription.pdLejos ?? ''),
            pdCerca: String(prescription.pdCerca ?? ''),
            alturaOD: String(prescription.alturaOD ?? ''),
            alturaOI: String(prescription.alturaOI ?? ''),
            prismaOD: String(prescription.prismaOD ?? ''),
            prismaBaseOD: prescription.prismaBaseOD || 'Nasal',
            prismaOI: String(prescription.prismaOI ?? ''),
            prismaBaseOI: prescription.prismaBaseOI || 'Nasal',
            observations: prescription.observations || '',
            convenio: prescription.convenio || '',
            prescriptionType: prescription.prescriptionType || 'eyeglasses',
            stockLensDetails: prescription.stockLensDetails || emptyStockLensDetails,
            contactLensDetails: prescription.contactLensDetails || emptyContactLensDetails,
        };
    }

    return {
        patientRUT: '',
        patientName: '',
        patientBirthDate: '',
        ophthalmologistId: '',
        prescriptionDate: formatDateToString(new Date()),
        prescriptionTime: new Date().toTimeString().slice(0, 5),
        lejosOD: { sph: '', cyl: '', axis: '' },
        lejosOI: { sph: '', cyl: '', axis: '' },
        cercaOD: { sph: '', cyl: '', axis: '' },
        cercaOI: { sph: '', cyl: '', axis: '' },
        add: '',
        add_int: '',
        pdLejos: '',
        pdCerca: '',
        alturaOD: '',
        alturaOI: '',
        prismaOD: '',
        prismaBaseOD: 'Nasal',
        prismaOI: '',
        prismaBaseOI: 'Nasal',
        observations: '',
        convenio: '',
        prescriptionType: 'eyeglasses',
        stockLensDetails: emptyStockLensDetails,
        contactLensDetails: emptyContactLensDetails,
    };
};

type StatusType = 'success' | 'warning' | 'error' | 'info';

const StatusPill: React.FC<{type: StatusType, message: string}> = ({ type, message }) => {
    const styles = {
        success: { bg: 'bg-green-100', text: 'text-green-800', icon: <i className="fa-solid fa-check-circle"></i> },
        warning: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: <i className="fa-solid fa-triangle-exclamation"></i> },
        error: { bg: 'bg-red-100', text: 'text-red-800', icon: <i className="fa-solid fa-times-circle"></i> },
        info: { bg: 'bg-blue-100', text: 'text-blue-800', icon: <i className="fa-solid fa-info-circle"></i> },
    };
    const style = styles[type];
    return (
        <div className={`flex items-start gap-2 p-2 rounded-md text-sm font-semibold ${style.bg} ${style.text}`}>
            <span className="mt-0.5">{style.icon}</span>
            <span>{message}</span>
        </div>
    );
};


// --- Sub-components for POS ---

const FullPrescriptionAnalysis: React.FC<{
    formData: any;
    themeColor: string;
    includeRightEye: boolean;
    includeLeftEye: boolean;
}> = ({ formData, themeColor, includeRightEye, includeLeftEye }) => {
    const [isOpen, setIsOpen] = useState(false);
    
    const patientAge = useMemo(() => getAge(formData.patientBirthDate), [formData.patientBirthDate]);

    const { errors, warnings, analysis } = useMemo(() => {
        const validationResult = validateAllPrescriptionValues(formData, patientAge, includeRightEye, includeLeftEye);
        
        const sphRE = parseFloat(formData.lejosOD.sph);
        const cylRE = parseFloat(formData.lejosOD.cyl) || 0;
        const axisRE = parseInt(formData.lejosOD.axis, 10) || 0;

        const sphLE = parseFloat(formData.lejosOI.sph);
        const cylLE = parseFloat(formData.lejosOI.cyl) || 0;
        const axisLE = parseInt(formData.lejosOI.axis, 10) || 0;
        
        const hasValidRE = includeRightEye && !isNaN(sphRE);
        const hasValidLE = includeLeftEye && !isNaN(sphLE);
        
        const analysisData = {
            rightEye: hasValidRE ? {
                transposition: transpose({ sphere: sphRE, cylinder: cylRE, axis: axisRE }),
                meridianPowers: calculateMeridianPowers(sphRE, cylRE, axisRE),
                sphericalEquivalent: sphericalEquivalent({ sphere: sphRE, cylinder: cylRE }),
                vertexConversion: vertexConversion(sphRE, DEFAULTS.VERTEX_DEFAULT_MM / 1000)
            } : null,
            leftEye: hasValidLE ? {
                transposition: transpose({ sphere: sphLE, cylinder: cylLE, axis: axisLE }),
                meridianPowers: calculateMeridianPowers(sphLE, cylLE, axisLE),
                sphericalEquivalent: sphericalEquivalent({ sphere: sphLE, cylinder: cylLE }),
                vertexConversion: vertexConversion(sphLE, DEFAULTS.VERTEX_DEFAULT_MM / 1000)
            } : null,
        };

        return { errors: validationResult.errors, warnings: validationResult.warnings, analysis: analysisData };

    }, [formData, patientAge, includeRightEye, includeLeftEye]);
    
    useEffect(() => {
        if (errors.length > 0) {
            setIsOpen(true);
        }
    }, [errors.length]);

    if (!analysis.rightEye && !analysis.leftEye && warnings.length === 0 && errors.length === 0 && !includeRightEye && !includeLeftEye) {
        return null;
    }
    
    const AnalysisItem: React.FC<{ label: string, value: string, unit?: string, themeColor: string}> = ({ label, value, unit, themeColor }) => (
         <div className="flex justify-between items-baseline">
            <span className="font-semibold text-gray-700">{label}:</span>
            <span className="font-bold text-lg" style={{ color: themeColor }}>
                {value} {unit && <span className="font-medium">{unit}</span>}
            </span>
        </div>
    );
    
    const hasErrors = errors.length > 0;
    const hasWarnings = warnings.length > 0 && !hasErrors;

    let headerBgClass = 'bg-white hover:bg-gray-50';
    let headerIconClass = `text-lg`;
    let headerTextClass = '';
    let themedStyle = { color: themeColor };

    if (hasErrors) {
        headerBgClass = 'bg-red-100 hover:bg-red-200';
        headerIconClass = 'text-red-600 text-xl';
        headerTextClass = 'text-red-800';
        themedStyle = { color: '#dc2626' }; // red-600
    } else if (hasWarnings) {
        headerBgClass = 'bg-yellow-100 hover:bg-yellow-200';
        headerIconClass = 'text-yellow-700 text-xl';
        headerTextClass = 'text-yellow-800';
        themedStyle = { color: '#d97706' }; // yellow-700
    } else {
        headerTextClass = `text-gray-800`
    }

    return (
        <div className="mt-4">
            <div className={`border rounded-lg overflow-hidden shadow-sm transition-all duration-300 ${hasErrors ? 'border-red-400' : hasWarnings ? 'border-yellow-400' : 'border-gray-200'}`}>
                <div 
                    onClick={() => setIsOpen(!isOpen)}
                    className={`p-3 flex justify-between items-center cursor-pointer transition-colors ${headerBgClass}`}
                    role="button"
                    aria-expanded={isOpen}
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsOpen(!isOpen) }}
                >
                    <div className="flex items-center gap-3">
                        <i className={`fa-solid ${hasErrors ? 'fa-circle-exclamation' : hasWarnings ? 'fa-triangle-exclamation' : 'fa-calculator'} ${headerIconClass}`} style={!hasErrors && !hasWarnings ? themedStyle : {}}></i>
                        <h4 className={`font-bold text-lg ${headerTextClass}`} style={!hasErrors && !hasWarnings ? themedStyle : {}}>
                           {hasErrors ? 'Errores en Receta' : hasWarnings ? 'Alertas en Receta' : 'Análisis Óptico Completo'}
                        </h4>
                    </div>
                    <div className="flex items-center gap-3">
                        { !isOpen && (
                            <div className="flex items-center gap-2 animate-fade-in">
                                {errors.length > 0 && (
                                    <span className="flex items-center gap-1 text-xs font-semibold bg-red-100 text-red-700 px-2 py-1 rounded-full">
                                        <i className="fa-solid fa-circle-exclamation"></i>
                                        {errors.length} {errors.length > 1 ? 'Errores' : 'Error'}
                                    </span>
                                )}
                                {warnings.length > 0 && (
                                    <span className="flex items-center gap-1 text-xs font-semibold bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full">
                                        <i className="fa-solid fa-triangle-exclamation"></i>
                                        {warnings.length} {warnings.length > 1 ? 'Alertas' : 'Alerta'}
                                    </span>
                                )}
                            </div>
                        )}
                        <span className="text-lg transition-transform duration-300" style={{ ...themedStyle, transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)'}}>
                            <i className="fa-solid fa-chevron-down"></i>
                        </span>
                    </div>
                </div>

                {isOpen && (
                    <div className="p-4 bg-gray-50 border-t space-y-4 animate-fade-in text-base">
                        {/* Clinical Errors */}
                         {errors.length > 0 && (
                            <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg shadow-md">
                                 <h5 className="flex items-center gap-2 font-bold text-lg text-red-800 mb-2">
                                    <i className="fa-solid fa-times-circle text-xl"></i>
                                    Errores a Corregir
                                 </h5>
                                 <ul className="list-disc list-inside space-y-1.5 text-red-700 text-base pl-2">
                                    {errors.map((err, i) => <li key={i}>{err}</li>)}
                                 </ul>
                            </div>
                        )}
                        {/* Clinical Warnings */}
                        {warnings.length > 0 && (
                            <div className="p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-r-lg shadow-md">
                                 <h5 className="flex items-center gap-2 font-bold text-lg text-yellow-800 mb-2">
                                    <i className="fa-solid fa-triangle-exclamation text-xl"></i>
                                     Alertas Clínicas y Sugerencias
                                 </h5>
                                 <ul className="list-disc list-inside space-y-1.5 text-yellow-700 text-base pl-2">
                                    {warnings.map((warn, i) => <li key={i}>{warn}</li>)}
                                 </ul>
                            </div>
                        )}
    
                        {(!hasErrors || analysis.rightEye || analysis.leftEye) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                               {/* Right Eye Column */}
                               {includeRightEye ? (
                                   <div className="space-y-4 p-3 rounded-lg bg-white border">
                                       <h4 className="font-bold text-lg text-gray-900 text-center mb-2">Ojo Derecho (OD)</h4>
                                       {analysis.rightEye ? (
                                           <div className="space-y-3">
                                               {analysis.rightEye.transposition && parseFloat(formData.lejosOD.cyl) !== 0 && <AnalysisItem label="Transposición" value={`${analysis.rightEye.transposition.sphere.toFixed(2)} / ${analysis.rightEye.transposition.cylinder.toFixed(2)} / ${analysis.rightEye.transposition.axis}°`} themeColor={themeColor} />}
                                               {analysis.rightEye.sphericalEquivalent && <AnalysisItem label="Eq. Esférico" value={analysis.rightEye.sphericalEquivalent.toFixed(2)} unit="D" themeColor={themeColor} />}
                                               {analysis.rightEye.meridianPowers && <AnalysisItem label="Pot. Merid." value={`${analysis.rightEye.meridianPowers.powerAtAxis}D @${analysis.rightEye.meridianPowers.axisMeridian}° | ${analysis.rightEye.meridianPowers.powerAt90deg}D @${analysis.rightEye.meridianPowers.perpendicularMeridian}°`} themeColor={themeColor} />}
                                               {analysis.rightEye.vertexConversion && Math.abs(parseFloat(formData.lejosOD.sph)) > 4 && <AnalysisItem label="Eq. Lente Contacto" value={analysis.rightEye.vertexConversion.toFixed(2)} unit="D" themeColor={themeColor} />}
                                           </div>
                                       ) : <p className="text-gray-400 text-center py-4">Datos incompletos.</p>}
                                   </div>
                               ) : <div className="p-3 rounded-lg bg-gray-100 text-center flex items-center justify-center"><p className="text-gray-500">Ojo Derecho no incluido</p></div>}
        
                               {/* Left Eye Column */}
                               {includeLeftEye ? (
                                   <div className="space-y-4 p-3 rounded-lg bg-white border">
                                       <h4 className="font-bold text-lg text-gray-900 text-center mb-2">Ojo Izquierdo (OI)</h4>
                                       {analysis.leftEye ? (
                                            <div className="space-y-3">
                                               {analysis.leftEye.transposition && parseFloat(formData.lejosOI.cyl) !== 0 && <AnalysisItem label="Transposición" value={`${analysis.leftEye.transposition.sphere.toFixed(2)} / ${analysis.leftEye.transposition.cylinder.toFixed(2)} / ${analysis.leftEye.transposition.axis}°`} themeColor={themeColor} />}
                                               {analysis.leftEye.sphericalEquivalent && <AnalysisItem label="Eq. Esférico" value={analysis.leftEye.sphericalEquivalent.toFixed(2)} unit="D" themeColor={themeColor} />}
                                               {analysis.leftEye.meridianPowers && <AnalysisItem label="Pot. Merid." value={`${analysis.leftEye.meridianPowers.powerAtAxis}D @${analysis.leftEye.meridianPowers.axisMeridian}° | ${analysis.leftEye.meridianPowers.powerAt90deg}D @${analysis.leftEye.meridianPowers.perpendicularMeridian}°`} themeColor={themeColor} />}
                                               {analysis.leftEye.vertexConversion && Math.abs(parseFloat(formData.lejosOI.sph)) > 4 && <AnalysisItem label="Eq. Lente Contacto" value={analysis.leftEye.vertexConversion.toFixed(2)} unit="D" themeColor={themeColor} />}
                                           </div>
                                       ) : <p className="text-gray-400 text-center py-4">Datos incompletos.</p>}
                                   </div>
                                ) : <div className="p-3 rounded-lg bg-gray-100 text-center flex items-center justify-center"><p className="text-gray-500">Ojo Izquierdo no incluido</p></div>}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const PatientDataRow = ({ label, value }: { label:string, value: string | number | null | undefined}) => (
    <div className="flex items-baseline text-base">
        <span className="w-24 text-gray-500 font-medium">{label}</span>
        <span className="font-semibold text-gray-800">{value || '-'}</span>
    </div>
);

const displayPrice = (price: number | PriceMatrix) => {
    if (typeof price === 'number') return formatCurrency(price);
    
    let minPrice = Infinity;
    const matrix = price as PriceMatrix;
    const allTiers = [
        ...(matrix.sphPositive || []), 
        ...(matrix.sphNegative || []), 
        ...(matrix.cylPurePositive || []),
        ...(matrix.cylPureNegative || []),
    ];

    for (const tier of allTiers) {
        if (tier.price < minPrice) minPrice = tier.price;
    }

    const combinedTiers = [
        ...(Object.values(matrix.sphWithPositiveCyl || {}).flat()),
        ...(Object.values(matrix.sphWithNegativeCyl || {}).flat()),
    ];

    for (const tier of combinedTiers) {
        if ((tier as CombinedPriceTier).price < minPrice) minPrice = (tier as CombinedPriceTier).price;
    }
    
    if (minPrice === Infinity) return 'Precio variable';
    
    return `desde ${formatCurrency(minPrice)}`;
};


const LensCard: React.FC<{
    lens: InventoryProduct;
    onAddToCart: (product: InventoryProduct) => void;
    themeColor: string;
    onImageClick: (url: string) => void;
}> = ({ lens, onAddToCart, themeColor, onImageClick }) => {
    const { stockLensDetails, price, cost } = lens;
    const isBackorder = (lens.stock === 0 && lens.source === 'local');
    
    const hasSalePrice = (typeof price === 'number' && price > 0) || (typeof price === 'object' && Object.keys(price).length > 0);
    const hasCost = cost > 0;

    const isNonExistent = !hasCost && !hasSalePrice;
    const isMissingSalePrice = hasCost && !hasSalePrice;

    const treatmentsString = stockLensDetails?.tratamientos?.join(', ') || 'Sin tratamientos';

    return (
        <div className={`border rounded-lg overflow-hidden flex flex-col transition-all duration-200 ease-in-out bg-white hover:shadow-lg hover:-translate-y-1 relative`}>
             {lens.imageUrl && (
                <div className="relative">
                    <img
                        src={lens.imageUrl}
                        alt={lens.name}
                        className="h-32 w-full object-cover cursor-pointer"
                        onClick={() => onImageClick(lens.imageUrl!)}
                    />
                    {lens.source === 'supplier' && (
                        <span className="absolute top-2 left-2 bg-blue-500 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1">
                            <i className="fa-solid fa-truck"></i>A Pedido
                        </span>
                    )}
                </div>
            )}
            {isBackorder && (
                 <span className="absolute top-2 right-2 bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded-full flex items-center gap-1 z-10">
                    <i className="fa-solid fa-clock"></i>A Pedido
                </span>
            )}
            <div className="p-3 flex flex-col flex-grow">
                <h5 className="font-bold text-gray-800 truncate" title={lens.name}>{lens.name}</h5>
                
                {isNonExistent ? (
                    <p className="font-semibold text-base text-red-600">Producto Inexistente</p>
                ) : isMissingSalePrice ? (
                    <p className="font-semibold text-base text-yellow-600">Sin precio de venta</p>
                ) : (
                    <p className="font-semibold text-lg" style={{ color: themeColor }}>{displayPrice(price)}</p>
                )}

                <div className="text-xs text-gray-500 mt-2 space-y-1 flex-grow">
                    <p title={stockLensDetails?.material}><i className="fa-solid fa-layer-group w-4"></i> <span className="font-semibold">Material:</span> {stockLensDetails?.material || 'N/A'}</p>
                    <p title={treatmentsString} className="truncate"><i className="fa-solid fa-shield-alt w-4"></i> <span className="font-semibold">Trat.:</span> {treatmentsString}</p>
                </div>
                <Button
                    size="sm"
                    onClick={() => onAddToCart(lens)}
                    themeColor={themeColor}
                    className="w-full mt-3"
                    disabled={isNonExistent}
                >
                    <i className="fa-solid fa-plus mr-2"></i>Añadir
                </Button>
            </div>
        </div>
    );
};

// --- Sub-component for Product Catalog ---
const ProductCatalog: React.FC<{
  inventory: InventoryProduct[];
  prescriptionData: any;
  onAddToCart: (product: InventoryProduct) => void;
  themeColor: string;
  setViewingImage: (url: string | null) => void;
  setIsScannerOpen: (isOpen: boolean) => void;
  setScanContext: (ctx: 'cart' | 'check') => void;
}> = ({ inventory, prescriptionData, onAddToCart, themeColor, setViewingImage, setIsScannerOpen, setScanContext }) => {
  const [productType, setProductType] = useState<'Armazones' | 'Accesorios' | 'Otros'>('Armazones');
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = useMemo(() => {
    let productTypes: string[];
    switch (productType) {
        case 'Armazones':
            productTypes = ['Armazones'];
            break;
        case 'Accesorios':
            productTypes = ['Accesorios', 'Soluciones'];
            break;
        case 'Otros':
            productTypes = ['Lentes de Contacto', 'Servicios'];
            break;
        default:
            productTypes = [];
    }
    
    const products = inventory.filter(p => productTypes.includes(p.type));
    
    if (!searchTerm) return products;
    
    return products.filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [inventory, productType, searchTerm]);

  const onImageClick = (url: string) => {
    setViewingImage(url);
  };
  
  return (
    <div className="space-y-4">
      <LensRecommender
        prescriptionData={prescriptionData}
        inventory={inventory}
        onAddToCart={onAddToCart}
        themeColor={themeColor}
        onImageClick={onImageClick}
      />
      
      <Card title="Catálogo de Productos Adicionales">
        <div className="flex justify-between items-center mb-4">
            <div className="flex bg-gray-100 rounded-lg p-1">
                <button onClick={() => setProductType('Armazones')} className={`px-4 py-1.5 rounded-md font-semibold text-sm transition-colors ${productType === 'Armazones' ? 'text-white shadow' : 'text-gray-600'}`} style={productType === 'Armazones' ? {backgroundColor: themeColor} : {}}>Productos y Armazones</button>
                <button onClick={() => setProductType('Accesorios')} className={`px-4 py-1.5 rounded-md font-semibold text-sm transition-colors ${productType === 'Accesorios' ? 'text-white shadow' : 'text-gray-600'}`} style={productType === 'Accesorios' ? {backgroundColor: themeColor} : {}}>Accesorios</button>
                <button onClick={() => setProductType('Otros')} className={`px-4 py-1.5 rounded-md font-semibold text-sm transition-colors ${productType === 'Otros' ? 'text-white shadow' : 'text-gray-600'}`} style={productType === 'Otros' ? {backgroundColor: themeColor} : {}}>Otros</button>
            </div>
             <div className="w-1/3 relative">
                 <Input 
                    placeholder="Buscar producto..." 
                    value={searchTerm} 
                    onChange={e => setSearchTerm(e.target.value)}
                    containerClassName="w-full"
                />
                 <Button variant="ghost" className="!absolute right-0 top-0 !px-3 !py-2" onClick={() => { setScanContext('cart'); setIsScannerOpen(true); }}>
                    <i className="fa-solid fa-barcode text-xl text-gray-500"></i>
                </Button>
            </div>
        </div>

        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-96 overflow-y-auto pr-2">
            {filteredProducts.map(product => (
              <LensCard key={product.id} lens={product} onAddToCart={onAddToCart} themeColor={themeColor} onImageClick={onImageClick} />
            ))}
          </div>
        ) : (
          <p className="text-center text-gray-500 py-8">No se encontraron productos en esta categoría.</p>
        )}
      </Card>
    </div>
  );
};

// --- Main Component ---
interface OpticalPOSProps {
  prescriptionToEdit?: Prescription | Quote | null;
  onSaleComplete: (saleDetails: { 
    customer: Partial<Customer>; 
    cart: CartItem[]; 
    total: number; 
    prescription: Prescription;
    paymentMethod: PaymentMethod;
    amountPaid?: number;
    changeGiven?: number;
    balanceDue?: number;
    labNotes?: string;
    originatingQuoteId?: string;
    sellerName?: string;
  }) => void;
  onQuoteComplete: (quote: Quote, prescription: Prescription) => void;
  customers: Customer[];
  setCustomers: React.Dispatch<React.SetStateAction<Customer[]>>;
  themeColor: string;
  inventory: InventoryProduct[];
  prescriptions: Prescription[];
  ophthalmologists: Ophthalmologist[];
  setOphthalmologists: React.Dispatch<React.SetStateAction<Ophthalmologist[]>>;
  branchId: string;
  onNavigate: (page: string, data?: any) => void;
  logoUrl: string | null;
  suppliers: Supplier[];
  branches: Branch[];
  setIsPosDirty: (isDirty: boolean) => void;
  gridInventoryData: InventoryData;
  contactLensGridData: InventoryData;
  gridColors: ColorInfo[];
  tenantId?: string;
  currentUser: User;
  gridFilterOptions: Record<keyof LensFilters, string[]>;
  setGridFilterOptions: React.Dispatch<React.SetStateAction<Record<keyof LensFilters, string[]>>>;
  promotions: Promotion[];
  users: User[];
}

const emptyNewOphthalmologist = { name: '', rut: '', specialty: 'Oftalmólogo', phone: '', insurance: '', medicalCenter: '', observations: '' };


const OpticalPOS: React.FC<OpticalPOSProps> = ({ prescriptionToEdit, onSaleComplete, onQuoteComplete, customers, setCustomers, themeColor, inventory, prescriptions, ophthalmologists, setOphthalmologists, branchId, onNavigate, logoUrl, suppliers, branches, setIsPosDirty, gridInventoryData, contactLensGridData, gridColors, tenantId, currentUser, gridFilterOptions, setGridFilterOptions, promotions, users }) => {
  // Update state type to include 'patient'
  const [activeView, setActiveView] = useState<'patient' | 'prescription' | 'products' | 'priceCheck'>('patient');
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearchInput, setCustomerSearchInput] = useState('');
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const customerSearchRef = useRef<HTMLDivElement>(null);
  const customerInputRef = useRef<HTMLInputElement>(null);

  const [isNewOphthalmologistModalOpen, setIsNewOphthalmologistModalOpen] = useState(false);
  const [newOphthalmologistForm, setNewOphthalmologistForm] = useState(emptyNewOphthalmologist);
  const [specialtyOptions, setSpecialtyOptions] = useState(['T.M.O.', 'Oftalmólogo', 'Contactólogo']);

  const [labNotes, setLabNotes] = useState('');
  const [includeRightEye, setIncludeRightEye] = useState(true);
  const [includeLeftEye, setIncludeLeftEye] = useState(true);

  const [isQuote, setIsQuote] = useState(false);
  const [isAbono, setIsAbono] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tarjeta de Débito');
  const [amountPaid, setAmountPaid] = useState('');
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanContext, setScanContext] = useState<'cart' | 'check'>('cart');
  
  const [labOrderModalData, setLabOrderModalData] = useState<{ to: string; subject: string; body: string; } | null>(null);
  const [copiedState, setCopiedState] = useState<'to' | 'subject' | 'body' | null>(null);
  
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isSubmitError, setIsSubmitError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({
    lejosOD: { sph: '', cyl: '', axis: '' },
    lejosOI: { sph: '', cyl: '', axis: '' },
    add: '',
    pdLejos: '',
    alturaOD: '',
    alturaOI: '',
  });

  const [lensStatusMessages, setLensStatusMessages] = useState<{ od: string; oi: string; odType: StatusType; oiType: StatusType; }>({ od: '', oi: '', odType: 'info', oiType: 'info' });
  const [lensPrices, setLensPrices] = useState<{ od: number | null; oi: number | null }>({ od: null, oi: null });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionStatus, setExtractionStatus] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const saveTimeoutRef = useRef<number | null>(null);

  const [originatingQuoteId, setOriginatingQuoteId] = useState<string | null>(null);
  const justLoadedQuote = useRef(false);
  
  const [selectedSellerId, setSelectedSellerId] = useState(currentUser.id.toString());

  // Price Check State
  const [priceCheckQuery, setPriceCheckQuery] = useState('');
  const [priceCheckResult, setPriceCheckResult] = useState<{ product: InventoryProduct; centralStock: number } | null>(null);
  const [relatedFrames, setRelatedFrames] = useState<InventoryProduct[]>([]);

  // Receipt Options State (Used in Summary Modal now)
  const [receiptOptions, setReceiptOptions] = useState({ whatsapp: false, email: false, print: true });

  // Summary Modal State
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [summaryData, setSummaryData] = useState<any>(null);
  const summaryBarcodeRef = useRef<HTMLCanvasElement>(null);

  const [formData, setFormData] = useState(() => {
    const savedForm = localStorage.getItem(POS_FORM_KEY);
    if (savedForm && !prescriptionToEdit) { // Only load draft if not editing a specific prescription
      try {
        return JSON.parse(savedForm);
      } catch (e) {
        console.error("Failed to parse saved form data", e);
      }
    }
    return createInitialState(prescriptionToEdit as Prescription | null);
  });
  
  const [cart, setCart] = useState<CartItem[]>(() => {
    const savedCart = localStorage.getItem(POS_CART_KEY);
    if (savedCart && !prescriptionToEdit) { // Only load draft if not editing
      try {
        return JSON.parse(savedCart);
      } catch (e) {
        console.error("Failed to parse saved cart data", e);
      }
    }
    return [];
  });

  const resetPOSState = useCallback(() => {
    setFormData(createInitialState(null));
    setCart([]);
    setSelectedCustomer(null);
    setCustomerSearchInput('');
    setAiAnalysis(null);
    setIsQuote(false);
    setIsAbono(false);
    setPaymentMethod('Tarjeta de Débito');
    setAmountPaid('');
    setLabNotes('');
    setIncludeRightEye(true);
    setIncludeLeftEye(true);
    setValidationErrors([]);
    setFieldErrors({
        lejosOD: { sph: '', cyl: '', axis: '' },
        lejosOI: { sph: '', cyl: '', axis: '' },
        add: '',
        pdLejos: '',
        alturaOD: '',
        alturaOI: '',
    });
    setLensStatusMessages({ od: '', oi: '', odType: 'info', oiType: 'info' });
    setLensPrices({ od: null, oi: null });
    setActiveView('patient'); // Reset to patient view
    setOriginatingQuoteId(null);
    setExtractionStatus(null);
    setIsSubmitError(false);
    setSelectedSellerId(currentUser.id.toString());
    setPriceCheckQuery('');
    setPriceCheckResult(null);
    setRelatedFrames([]);
    setReceiptOptions({ whatsapp: false, email: false, print: true });
    setIsSummaryModalOpen(false);
    setSummaryData(null);
  }, [currentUser.id]);

  // Effect to save draft to localStorage
  useEffect(() => {
    setSaveStatus('saving');
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = window.setTimeout(() => {
      try {
        localStorage.setItem(POS_FORM_KEY, JSON.stringify(formData));
        localStorage.setItem(POS_CART_KEY, JSON.stringify(cart));
        setSaveStatus('saved');
      } catch (e) {
        console.error("Failed to save draft to localStorage", e);
        setSaveStatus('unsaved');
      }
    }, 500); // Debounce saving

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [formData, cart]);

  useEffect(() => {
    if (isSubmitError) setIsSubmitError(false);
  }, [cart]);

  // Draw barcode when summary modal opens
  useEffect(() => {
    if (isSummaryModalOpen && summaryData?.tempId && summaryBarcodeRef.current) {
        try {
            JsBarcode(summaryBarcodeRef.current, summaryData.tempId, {
                format: "CODE128",
                width: 2,
                height: 50,
                displayValue: true,
                fontSize: 12,
                margin: 10
            });
        } catch (error) {
            console.error("Error generating summary barcode:", error);
        }
    }
  }, [isSummaryModalOpen, summaryData]);


  const patientAge = useMemo(() => getAge(formData.patientBirthDate), [formData.patientBirthDate]);

  useEffect(() => {
    setIsPosDirty(cart.length > 0);
  }, [cart, setIsPosDirty]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
        if (cart.length > 0) {
            event.preventDefault();
            event.returnValue = '';
            return '';
        }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [cart.length]);

  const { errors: prescriptionErrors } = useMemo(() => {
      return validateAllPrescriptionValues(formData, patientAge, includeRightEye, includeLeftEye);
  }, [formData, patientAge, includeRightEye, includeLeftEye]);

  const handleCrystalFiltersChange = (updates: Partial<LensFilters>) => {
    setFormData(prev => {
        const newStockLensDetails = { ...prev.stockLensDetails };
        for (const key in updates) {
            const typedKey = key as keyof LensFilters;
            if (typedKey === 'tratamiento') {
                newStockLensDetails.tratamientos = [(updates as any)[typedKey] || ''];
            } else {
                (newStockLensDetails as any)[typedKey] = (updates as any)[typedKey];
            }
        }
        return {
            ...prev,
            stockLensDetails: newStockLensDetails
        };
    });
};

const lensFiltersFromStockDetails = (details: StockLensDetails): LensFilters => ({
    foco: details.foco,
    material: details.material,
    color: details.color,
    fotocromatico: details.fotocromatico,
    tratamiento: details.tratamientos?.[0] || '',
    diametro: details.diametro,
    adicion: details.adicion,
    indiceRefraccion: details.indiceRefraccion,
    supplier: (details as any).supplier || 'Mercavisión',
});

const handleAddFilterOption = (filterName: keyof LensFilters, newOption: string) => {
    setGridFilterOptions(prev => {
        const currentOptions = prev[filterName] || [];
        if (currentOptions.includes(newOption)) return prev;
        return {
            ...prev,
            [filterName]: [...currentOptions, newOption]
        };
    });
    handleCrystalFiltersChange({ [filterName]: newOption });
};

  useEffect(() => {
    if (prescriptionToEdit) {
        // Clear any existing draft when loading a prescription or quote
        localStorage.removeItem(POS_FORM_KEY);
        localStorage.removeItem(POS_CART_KEY);
        
        let rx: Prescription | undefined;
        let customerId: string | undefined;
        let customerRut: string | undefined;

        // Duck typing to check if it's a Quote or Prescription
        if ('items' in prescriptionToEdit && 'total' in prescriptionToEdit) {
            const quote = prescriptionToEdit as Quote;
            justLoadedQuote.current = true; // Flag to prevent auto-lens finder from overwriting cart
            setCart(quote.items);
            setOriginatingQuoteId(quote.id);
            rx = prescriptions.find(p => p.id === quote.prescriptionId);
            customerId = quote.customerId;
        } else {
            rx = prescriptionToEdit as Prescription;
            customerRut = rx.patientRUT;
        }

        if (rx) {
            setFormData(createInitialState(rx));
            setIncludeRightEye(rx.rightEye.sph !== 0 || rx.rightEye.cyl !== 0);
            setIncludeLeftEye(rx.leftEye.sph !== 0 || rx.leftEye.cyl !== 0);
        }

        const customer = customers.find(c => c.id === customerId || c.rut === customerRut);
        if (customer) {
            setSelectedCustomer(customer);
        }
        
        setActiveView('products'); // Go to products if editing
    }
}, [prescriptionToEdit, customers, prescriptions]);


  useEffect(() => {
    if(selectedCustomer) {
        setFormData(prev => ({
            ...prev,
            patientName: selectedCustomer.name,
            patientRUT: selectedCustomer.rut,
            patientBirthDate: selectedCustomer.birthDate,
        }));
    } else {
        // When customer is deselected, clear the form fields tied to them
        setFormData(prev => ({
            ...prev,
            patientName: '',
            patientRUT: '',
            patientBirthDate: ''
        }));
    }
  }, [selectedCustomer]);
  
  // Automatic calculation for Near Vision
    useEffect(() => {
        const pFloat = (val: string) => val === '' ? NaN : parseFloat(val);
        const addNum = pFloat(formData.add);
        if (isNaN(addNum)) {
            // Clear cerca values if ADD is removed
            setFormData(prev => ({ 
                ...prev, 
                cercaOD: { ...prev.cercaOD, sph: '', cyl: '', axis: '' }, 
                cercaOI: { ...prev.cercaOI, sph: '', cyl: '', axis: '' } 
            }));
            return;
        };

        const sphOD = pFloat(formData.lejosOD.sph);
        const sphOI = pFloat(formData.lejosOI.sph);

        const newCercaOD = {
            sph: !isNaN(sphOD) ? (sphOD + addNum).toFixed(2) : '',
            cyl: formData.lejosOD.cyl || '',
            axis: formData.lejosOD.axis || '',
        };

        const newCercaOI = {
            sph: !isNaN(sphOI) ? (sphOI + addNum).toFixed(2) : '',
            cyl: formData.lejosOI.cyl || '',
            axis: formData.lejosOI.axis || '',
        };
        
        // Only update if there's an actual change to avoid loops
        if(JSON.stringify(newCercaOD) !== JSON.stringify(formData.cercaOD) || JSON.stringify(newCercaOI) !== JSON.stringify(formData.cercaOI)) {
           setFormData(prev => ({
                ...prev,
                cercaOD: newCercaOD,
                cercaOI: newCercaOI,
            }));
        }

    }, [formData.lejosOD, formData.lejosOI, formData.add]);


    // Automation for Near PD
    useEffect(() => {
        const addValue = Number(formData.add);
        const pdLejosValue = Number(formData.pdLejos);

        let newPdCerca = '';
        // Common clinical rule: Near PD is 2mm less than Far PD for standard reading distance.
        if (addValue > 0 && pdLejosValue > 0) {
            newPdCerca = String(pdLejosValue - 2);
        }
        
        setFormData(prev => ({ ...prev, pdCerca: newPdCerca }));
        
  }, [formData.add, formData.pdLejos]);

  // Handle clicks outside to close customer dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (customerSearchRef.current && !customerSearchRef.current.contains(event.target as Node)) {
            setIsCustomerDropdownOpen(false);
        }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
        document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleToggleEye = (eye: 'right' | 'left', isIncluded: boolean) => {
    const lejosKey = eye === 'right' ? 'lejosOD' : 'lejosOI';
    const cercaKey = eye === 'right' ? 'cercaOD' : 'cercaOI';
    const alturaKey = eye === 'right' ? 'alturaOD' : 'alturaOI';
    const prismaKey = eye === 'right' ? 'prismaOD' : 'prismaOI';
    
    if (eye === 'right') setIncludeRightEye(isIncluded);
    else setIncludeLeftEye(isIncluded);

    if (!isIncluded) {
        setFormData(prev => ({
            ...prev,
            [lejosKey]: { sph: '', cyl: '', axis: '' },
            [cercaKey]: { sph: '', cyl: '', axis: '' },
            [alturaKey]: '',
            [prismaKey]: '',
        }));
    }
  };
  
    const validateField = (name: string, value: string): string => {
        if (value.trim() === '' || value === '-' || value === '+') return ''; // Allow typing empty/signs

        const numValue = parseFloat(value);
        if (isNaN(numValue)) return 'Valor numérico inválido.';

        const isAxis = name.endsWith('.axis');
        const isSph = name.endsWith('.sph');
        const isCyl = name.endsWith('.cyl');

        if (isSph) {
            if (!isValidNumber(numValue, DEFAULTS.SPH_MIN, DEFAULTS.SPH_MAX, 0.25)) return `Rango: ${DEFAULTS.SPH_MIN} a ${DEFAULTS.SPH_MAX}`;
        } else if (isCyl) {
            if (!isValidNumber(numValue, DEFAULTS.CYL_MIN_NEG, DEFAULTS.CYL_MAX_POS, 0.25)) return `Rango: ${DEFAULTS.CYL_MIN_NEG} a ${DEFAULTS.CYL_MAX_POS}`;
        } else if (isAxis) {
            if (!Number.isInteger(numValue) || numValue < DEFAULTS.AXIS_MIN || numValue > DEFAULTS.AXIS_MAX) return `Rango: ${DEFAULTS.AXIS_MIN}° a ${DEFAULTS.AXIS_MAX}° (entero).`;
        } else if (name === 'add') {
            if (numValue !== 0 && !isValidNumber(numValue, 0.75, 4.0, 0.25)) return 'Rango: 0.75 a 4.00';
        } else if (name === 'pdLejos') {
            if (!isValidNumber(numValue, 40, 80, 0.5)) return 'Rango: 40 a 80';
        } else if (name === 'alturaOD' || name === 'alturaOI') {
            if (value !== '' && !isValidNumber(numValue, 10, 35, 0.5)) return 'Rango: 10 a 35';
        }
        return '';
    };

    const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        
        if (name === 'ophthalmologistId' && value === 'add_new') {
            setIsNewOphthalmologistModalOpen(true);
            setFormData(prev => ({ ...prev, ophthalmologistId: '' }));
            return;
        }
        
        setFormData(prevFormData => {
            const newFormData = JSON.parse(JSON.stringify(prevFormData)); // Deep copy to avoid mutation issues
            const keys = name.split('.');

            let currentForm = newFormData;
            for (let i = 0; i < keys.length - 1; i++) {
                currentForm = currentForm[keys[i]];
            }
            currentForm[keys[keys.length - 1]] = value;

            setFieldErrors(prevErrors => {
                const newErrors = JSON.parse(JSON.stringify(prevErrors));
                
                const validateSingleField = (fieldName: string, fieldValue: string, currentFormData: typeof newFormData) => {
                    let err = validateField(fieldName, fieldValue);
                    if (fieldName.endsWith('.axis')) {
                        const eye = fieldName.startsWith('lejosOD') ? 'lejosOD' : 'lejosOI';
                        const cylValue = parseFloat(currentFormData[eye].cyl);
                        if (!isNaN(cylValue) && cylValue !== 0 && fieldValue.trim() === '') {
                            err = 'Eje es obligatorio.';
                        }
                    }
                    return err;
                };

                let currentError = newErrors;
                for (let i = 0; i < keys.length - 1; i++) {
                    // Guard against crash if path doesn't exist (e.g., for stockLensDetails)
                    if (!currentError[keys[i]]) {
                        return prevErrors;
                    }
                    currentError = currentError[keys[i]];
                }
                
                // Guard against setting property on a non-object or if property doesn't exist
                if (typeof currentError === 'object' && Object.prototype.hasOwnProperty.call(currentError, keys[keys.length - 1])) {
                    currentError[keys[keys.length - 1]] = validateSingleField(name, value, newFormData);
                } else {
                    return prevErrors;
                }
                
                if (name.endsWith('.cyl')) {
                    const eye = name.startsWith('lejosOD') ? 'lejosOD' : 'lejosOI';
                    const axisName = `${eye}.axis`;
                    const axisValue = newFormData[eye].axis;
                    newErrors[eye].axis = validateSingleField(axisName, axisValue, newFormData);
                }

                return newErrors;
            });

            return newFormData;
        });
    };
  
  // UX Improvement: Attempt to auto-select lens 'adicion' from prescription 'add'.
  useEffect(() => {
    const pFloat = (val: string) => val === '' ? NaN : parseFloat(val);
    const addNum = pFloat(formData.add);
    if (isNaN(addNum) || formData.stockLensDetails.foco === 'Monofocal') return;
    
    // This logic relies on dynamicLensOptions which is now in CrystalDefinition component.
    // To avoid duplicating, we'll assume the list of additions is available.
    // For now, we'll use the hardcoded list from constants which is a reasonable approximation.
    const addOptions = INITIAL_FILTER_OPTIONS.adicion.map(pFloat).filter(v => !isNaN(v));

    if(addOptions.length === 0) return;
    
    const closestOption = addOptions.reduce((prev, curr) => {
        return (Math.abs(curr - addNum) < Math.abs(prev - addNum) ? curr : prev);
    });

    const closestOptionString = closestOption.toFixed(2);
    
    if (INITIAL_FILTER_OPTIONS.adicion.includes(closestOptionString) && formData.stockLensDetails.adicion !== closestOptionString) {
         handleCrystalFiltersChange({ adicion: closestOptionString });
    }
  }, [formData.add, formData.stockLensDetails.foco]);


  // EFFECT: Find lens in grid based on "Definir Cristal" and Rx, then add to cart and set price.
  useEffect(() => {
    if (justLoadedQuote.current) {
        justLoadedQuote.current = false;
        return;
    }

    const findClosestValue = (value: number, availableValues: string[]) => {
        if (isNaN(value)) return null;
        const roundedValue = (Math.round(value * 4) / 4).toFixed(2);
        return availableValues.includes(roundedValue) ? roundedValue : null;
    };
    
    const clearAndReset = () => {
        setCart(prev => prev.filter(item => item.type !== 'Lentes' && item.type !== 'Lentes de Contacto'));
        setLensStatusMessages({ od: '', oi: '', odType: 'info', oiType: 'info' });
        setLensPrices({ od: null, oi: null });
    };

    if (formData.prescriptionType === 'eyeglasses') {
        const { foco, material } = formData.stockLensDetails;
        if (!foco || !material) {
            clearAndReset();
            return;
        }

        const createLensProduct = (sph: string, cyl: string, cellData: CellData, gridKey: string, isBackorder: boolean = false): CartItem => {
            const { material, foco, tratamientos } = formData.stockLensDetails;
            const colorInfo = gridColors.find(c => c.value === cellData.color);
            const baseName = `Lente de Stock: ${foco} ${material}`;
            const fullName = `${baseName} (${sph} / ${cyl})`;
            const sku = `GRID-${foco.slice(0,2)}-${material.slice(0,3)}-${sph}-${cyl}`.toUpperCase();
            
            const salePrice = cellData.salePrice!;
            const costPrice = colorInfo?.price ?? 0;

            return {
                id: sku, sku, name: fullName, type: 'Lentes',
                price: salePrice,
                cost: costPrice,
                stock: cellData.stock,
                supplier: 'Stock Interno', source: 'local',
                imageUrl: 'https://placehold.co/400x300/d1fae5/10b981?text=Cristal+Stock',
                quantity: 1,
                stockLensDetails: formData.stockLensDetails,
                calculatedPrice: salePrice,
                branchId,
                isBackorder,
                additionalFields: { gridKey: gridKey, gridSph: sph, gridCyl: cyl },
                isPromoEligible: cellData.isPromoEligible,
            };
        };
        
        const findAndAddLensFromGrid = () => {
            const { material, foco, tratamientos, color, diametro, fotocromatico, indiceRefraccion, adicion } = formData.stockLensDetails;
            if ((foco === 'Bifocal' || foco === 'Multifocal') && (!adicion || adicion === '0')) {
                const message = 'ℹ️ Seleccione una adición para el lente.';
                setLensStatusMessages({ od: includeRightEye ? message : '', oi: includeLeftEye ? message : '', odType: 'info', oiType: 'info' });
                clearAndReset();
                return;
            }

            const tratamientoString = tratamientos?.[0] || 'Sin Tratamiento';
            // FIX: The 'supplier' property was missing, which is required by the LensFilters type.
            // It is accessed from `formData.stockLensDetails` with a type assertion and a default value.
            const currentFilters: LensFilters = { foco, material, color, fotocromatico: fotocromatico || 'Sin Fotocromático', tratamiento: tratamientoString, diametro: diametro || '70', adicion: adicion || '0', indiceRefraccion: indiceRefraccion || '1.56', supplier: (formData.stockLensDetails as any).supplier || 'Mercavisión' };
            const findGrid = (filtersToTry: LensFilters): { grid: GridData | undefined, key: string | undefined } => {
                const sortedKeys = (Object.keys(filtersToTry) as Array<keyof LensFilters>).sort();
                const key = sortedKeys.map(k => filtersToTry[k]).join('|');
                return { grid: gridInventoryData[key], key };
            }
            
            let { grid: matchingGrid, key: matchingGridKey } = findGrid(currentFilters);
            if (!matchingGrid && currentFilters.color === 'Blanco') {
                const legacyResult = findGrid({ ...currentFilters, color: 'Sin color' });
                if (legacyResult.grid) { [matchingGrid, matchingGridKey] = [legacyResult.grid, legacyResult.key]; }
            } else if (!matchingGrid && currentFilters.color === 'Sin color') {
                const legacyResult = findGrid({ ...currentFilters, color: 'Blanco' });
                if (legacyResult.grid) { [matchingGrid, matchingGridKey] = [legacyResult.grid, legacyResult.key]; }
            }

            if (!matchingGrid || !matchingGridKey) {
                const msg = '❌ Cristal no existente.';
                // Instead of clearAndReset which clears messages, manually clear cart/prices and set error.
                setCart(prev => prev.filter(item => item.type !== 'Lentes' && item.type !== 'Lentes de Contacto'));
                setLensPrices({ od: null, oi: null });
                setLensStatusMessages({ od: includeRightEye ? msg : '', oi: includeLeftEye ? msg : '', odType: 'error', oiType: 'error' });
                return;
            }

            const processEye = (sph: number, cyl: number, eyeLabel: 'OD' | 'OI'): { status: string; statusType: StatusType; price: number | null; lens: CartItem | null } => {
                if (isNaN(sph)) return { status: '', statusType: 'info', price: null, lens: null };
                const sph_grid = findClosestValue(sph, SPHERE_VALUES);
                const cyl_grid = findClosestValue(cyl, CYLINDER_VALUES);

                if (!sph_grid || !cyl_grid) return { status: `❌ Graduación fuera de rango de stock (${eyeLabel})`, statusType: 'error', price: null, lens: null };
                
                const cellData = matchingGrid[sph_grid]?.[cyl_grid];

                if (!cellData || !cellData.color) return { status: `❌ Cristal no existente (${eyeLabel})`, statusType: 'error', price: null, lens: null };
                
                const isOutOfStock = cellData.stock <= 0;
                
                if (cellData.salePrice === undefined || cellData.salePrice <= 0) {
                     const tempCellDataWithZeroPrice = { ...cellData, salePrice: 0 };
                     const lensProduct = createLensProduct(sph_grid, cyl_grid, tempCellDataWithZeroPrice, matchingGridKey, isOutOfStock);
                    return { status: `⚠️ Producto disponible con precio no asignado (${eyeLabel})`, statusType: 'warning', price: 0, lens: lensProduct };
                }

                const lensProduct = createLensProduct(sph_grid, cyl_grid, cellData, matchingGridKey, isOutOfStock);
                return {
                    status: isOutOfStock ? `⚠️ A pedido (sin stock) (${eyeLabel})` : `✅ Cristal encontrado en stock (${eyeLabel})`,
                    statusType: isOutOfStock ? 'warning' : 'success',
                    price: lensProduct.calculatedPrice!,
                    lens: lensProduct,
                };
            };
            
            let lensesToAdd: CartItem[] = [];
            const newStatus = { od: '', oi: '', odType: 'info' as StatusType, oiType: 'info' as StatusType };
            const newPrices = { od: null as number | null, oi: null as number | null };
            
            const { lejosOD, lejosOI } = formData;
            const sphRE = parseFloat(lejosOD.sph), cylRE = parseFloat(lejosOD.cyl) || 0;
            const sphLE = parseFloat(lejosOI.sph), cylLE = parseFloat(lejosOI.cyl) || 0;

            let odResult: ReturnType<typeof processEye> | null = null;
            if (includeRightEye) {
                odResult = processEye(sphRE, cylRE, 'OD');
                newStatus.od = odResult.status;
                newStatus.odType = odResult.statusType;
                newPrices.od = odResult.price;
                if (odResult.lens) lensesToAdd.push(odResult.lens);
            }
            
            let oiResult: ReturnType<typeof processEye> | null = null;
            if (includeLeftEye) {
                oiResult = processEye(sphLE, cylLE, 'OI');
                newPrices.oi = oiResult.price;

                const isSameAsOD = includeRightEye && odResult?.lens && oiResult?.lens && odResult.lens.additionalFields.gridSph === oiResult.lens.additionalFields.gridSph && odResult.lens.additionalFields.gridCyl === oiResult.lens.additionalFields.gridCyl;

                if (isSameAsOD && lensesToAdd.length > 0) {
                    lensesToAdd[0].quantity = 2;
                    const cellData = matchingGrid[odResult!.lens!.additionalFields.gridSph]![odResult!.lens!.additionalFields.gridCyl]!;
                    if (cellData.stock < 2) {
                        lensesToAdd[0].isBackorder = true;
                        newStatus.od = `⚠️ Par a pedido (stock: ${cellData.stock})`;
                        newStatus.odType = 'warning';
                    } else {
                        newStatus.od = `✅ Par de cristales agregado`;
                        newStatus.odType = 'success';
                    }
                    newStatus.oi = '';
                } else {
                    if (oiResult.lens) lensesToAdd.push(oiResult.lens);
                    if (!includeRightEye || odResult?.status !== oiResult.status) {
                        newStatus.oi = oiResult.status;
                        newStatus.oiType = oiResult.statusType;
                    }
                }
            }
            setLensStatusMessages(newStatus);
            setLensPrices(newPrices);
            setCart(prevCart => [...prevCart.filter(item => item.type !== 'Lentes'), ...lensesToAdd]);
        };
        findAndAddLensFromGrid();
    } else if (formData.prescriptionType === 'contactLenses') {
        // Similar Logic for Contact Lenses
        const { nombreProducto, marca } = formData.contactLensDetails;
        if(!nombreProducto || !marca) {
            clearAndReset();
            return;
        }

        const createContactLensProduct = (sph: string, cyl: string, cellData: CellData, gridKey: string, isBackorder: boolean = false): CartItem => {
            const colorInfo = gridColors.find(c => c.value === cellData.color);
            const name = `Lente de Contacto: ${nombreProducto || marca} (${sph} / ${cyl})`;
            const sku = `CL-GRID-${gridKey}-${sph}-${cyl}`.replace(/\|/g, '-').toUpperCase();
            
            const salePrice = cellData.salePrice!;
            const costPrice = colorInfo?.price ?? 0;

            return {
                id: sku, sku, name, type: 'Lentes de Contacto',
                price: salePrice, cost: costPrice, stock: cellData.stock,
                supplier: 'Stock Interno', source: 'local',
                imageUrl: 'https://placehold.co/400x300/a5f3fc/0891b2?text=Lente+Contacto',
                quantity: 1, contactLensDetails: formData.contactLensDetails,
                calculatedPrice: salePrice, branchId, isBackorder,
                additionalFields: { gridKey, gridSph: sph, gridCyl: cyl }
            };
        };

        const findAndAddContactLensFromGrid = () => {
            const keyParts: Partial<ContactLensFilters> = { ...formData.contactLensDetails };
            const currentGridKey = (Object.keys(keyParts) as Array<keyof ContactLensFilters>).sort().map(key => keyParts[key] || '').join('|');
            const matchingGrid = contactLensGridData[currentGridKey];

            if (!matchingGrid) {
                const msg = '❌ Lente de contacto no existe para esta configuración.';
                setCart(prev => prev.filter(item => item.type !== 'Lentes' && item.type !== 'Lentes de Contacto'));
                setLensPrices({ od: null, oi: null });
                setLensStatusMessages({ od: includeRightEye ? msg : '', oi: includeLeftEye ? msg : '', odType: 'error', oiType: 'error' });
                return;
            }

            const processEye = (sph: number, cyl: number, eyeLabel: 'OD' | 'OI'): { status: string; statusType: StatusType; price: number | null; lens: CartItem | null } => {
                 if (isNaN(sph)) return { status: '', statusType: 'info', price: null, lens: null };
                const sph_grid = findClosestValue(sph, SPHERE_VALUES);
                const cyl_grid = findClosestValue(cyl, CYLINDER_VALUES);
                if (!sph_grid || !cyl_grid) return { status: `❌ Graduación fuera de rango (${eyeLabel})`, statusType: 'error', price: null, lens: null };
                const cellData = matchingGrid[sph_grid]?.[cyl_grid];
                if (!cellData || !cellData.color) return { status: `❌ Lente no existe para graduación (${eyeLabel})`, statusType: 'error', price: null, lens: null };
                if (cellData.salePrice === undefined || cellData.salePrice <= 0) {
                    const tempCellDataWithZeroPrice = { ...cellData, salePrice: 0 };
                    const lensProduct = createContactLensProduct(sph_grid, cyl_grid, tempCellDataWithZeroPrice, currentGridKey, cellData.stock <= 0);
                    return { status: `⚠️ Disponible, sin precio de venta (${eyeLabel})`, statusType: 'warning', price: 0, lens: lensProduct };
                }
                const isOutOfStock = cellData.stock <= 0;
                const lensProduct = createContactLensProduct(sph_grid, cyl_grid, cellData, currentGridKey, isOutOfStock);
                return {
                    status: isOutOfStock ? `⚠️ A pedido (sin stock) (${eyeLabel})` : `✅ Encontrado en stock (${eyeLabel})`,
                    statusType: isOutOfStock ? 'warning' : 'success',
                    price: lensProduct.calculatedPrice!,
                    lens: lensProduct
                };
            };
            
            let lensesToAdd: CartItem[] = [];
            const newStatus = { od: '', oi: '', odType: 'info' as StatusType, oiType: 'info' as StatusType };
            const newPrices = { od: null as number | null, oi: null as number | null };
            
            const { lejosOD, lejosOI } = formData;
            const sphRE = parseFloat(lejosOD.sph), cylRE = parseFloat(lejosOD.cyl) || 0;
            const sphLE = parseFloat(lejosOI.sph), cylLE = parseFloat(lejosOI.cyl) || 0;

            let odResult: ReturnType<typeof processEye> | null = null;
            if (includeRightEye) {
                odResult = processEye(sphRE, cylRE, 'OD');
                newStatus.od = odResult.status;
                newStatus.odType = odResult.statusType;
                newPrices.od = odResult.price;
                if (odResult.lens) lensesToAdd.push(odResult.lens);
            }
            
            let oiResult: ReturnType<typeof processEye> | null = null;
            if (includeLeftEye) {
                oiResult = processEye(sphLE, cylLE, 'OI');
                newPrices.oi = oiResult.price;
                const isSameAsOD = includeRightEye && odResult?.lens && oiResult?.lens && odResult.lens.additionalFields.gridSph === oiResult.lens.additionalFields.gridSph && odResult.lens.additionalFields.gridCyl === oiResult.lens.additionalFields.gridCyl;

                if (isSameAsOD && lensesToAdd.length > 0) {
                    lensesToAdd[0].quantity = 2;
                    const cellData = matchingGrid[odResult!.lens!.additionalFields.gridSph]![odResult!.lens!.additionalFields.gridCyl]!;
                    if (cellData.stock < 2) {
                        lensesToAdd[0].isBackorder = true;
                        newStatus.od = `⚠️ Par a pedido (stock: ${cellData.stock})`;
                        newStatus.odType = 'warning';
                    } else {
                        newStatus.od = `✅ Par agregado`;
                        newStatus.odType = 'success';
                    }
                    newStatus.oi = '';
                } else {
                    if (oiResult.lens) lensesToAdd.push(oiResult.lens);
                    if (!includeRightEye || odResult?.status !== oiResult.status) {
                        newStatus.oi = oiResult.status;
                        newStatus.oiType = oiResult.statusType;
                    }
                }
            }
            setLensStatusMessages(newStatus);
            setLensPrices(newPrices);
            setCart(prevCart => [...prevCart.filter(item => item.type !== 'Lentes de Contacto'), ...lensesToAdd]);
        };
        findAndAddContactLensFromGrid();
    } else {
        clearAndReset();
    }
}, [formData.prescriptionType, formData.stockLensDetails, formData.contactLensDetails, formData.lejosOD, formData.lejosOI, includeRightEye, includeLeftEye, gridInventoryData, contactLensGridData, gridColors, branchId]);

  const promotionAnalysis = useMemo(() => {
    const promoFrame = cart.find(item => item.type === 'Armazones' && item.promotionId);
    if (!promoFrame) {
        return { appliedPromo: null, itemsInPromo: [] };
    }

    const promoCrystal = cart.find(item => item.type === 'Lentes' && item.isPromoEligible);
    if (!promoCrystal) {
        return { appliedPromo: null, itemsInPromo: [] };
    }
    
    const promotion = promotions.find(p => p.id === promoFrame.promotionId);
    if (promotion && promotion.type === 'ArmazonCristal') {
        return {
            appliedPromo: promotion,
            itemsInPromo: [promoFrame.id, promoCrystal.id],
        };
    }

    return { appliedPromo: null, itemsInPromo: [] };

  }, [cart, promotions]);

  const total = useMemo(() => {
    const { appliedPromo, itemsInPromo } = promotionAnalysis;

    if (appliedPromo) {
        let runningTotal = appliedPromo.price;
        cart.forEach(item => {
            if (!itemsInPromo.includes(item.id)) {
                const itemPrice = item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0);
                runningTotal += itemPrice * item.quantity;
            }
        });
        return runningTotal;
    }

    // Default calculation if no promo
    return cart.reduce((sum, item) => {
        const itemPrice = item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0);
        return sum + itemPrice * item.quantity;
    }, 0);
  }, [cart, promotionAnalysis]);

  // Salesperson selection logic: Include Master and users with access
  const availableSellers = useMemo(() => {
      return users.filter(u => (u.role === 'Master' || u.accessibleBranchIds.includes(branchId)) && u.status === 'Activo');
  }, [users, branchId]);

  // --- Process final Sale (after modal check) ---
  const finalizeSaleDirectly = (saleData: any) => {
      onSaleComplete(saleData);
      
      // Print Receipt
      if (receiptOptions.print) {
          const branchName = branches.find(b => b.id === branchId)?.name || 'Sucursal';
          const frame = saleData.cart.find((item: any) => item.type === 'Armazones');
          
          // Use summaryData for consistency if available, otherwise fallback
          const orderId = summaryData?.tempId || `TEMP-${Date.now()}`; 
          
          const ticketData = {
              orderId: orderId,
              saleDateTime: `${formatDateToString(new Date())} ${new Date().toTimeString().slice(0, 5)}`,
              branchName: branchName,
              customerName: saleData.customer.name,
              sellerName: saleData.sellerName || currentUser.name,
              convenio: formData.convenio,
              total: saleData.total,
              amountPaid: saleData.amountPaid, // passed from summary calculation
              prescription: saleData.prescription,
              frame: frame,
              type: 'sale' as const,
          };
          
          try {
              const html = generateTicketHtml(ticketData);
              printHtml(html);
          } catch (e) {
              console.error("Error printing receipt:", e);
          }
      }
      
      // Receipt Checks
      if (receiptOptions.whatsapp) {
          console.log("Simulating WhatsApp send for Sale ID:", saleData.id || "New Sale");
          alert("Mensaje enviado");
      }
      
      if (receiptOptions.email) {
          console.log("Simulating Email send for Sale ID:", saleData.id || "New Sale");
          alert("Correo Enviado");
      }

      alert('Venta exitosa');
      resetPOSState();
  };

  const handleFinalize = async () => {
    const lensWithoutPrice = cart.find(item => {
        if (item.type !== 'Lentes' && item.type !== 'Lentes de Contacto') {
            return false;
        }
        const itemPrice = item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0);
        return itemPrice <= 0;
    });

    if (lensWithoutPrice) {
        setIsSubmitError(true);
        setValidationErrors([`El producto "${lensWithoutPrice.name}" no tiene precio de venta asignado. No se puede procesar la venta.`]);
        return; 
    }
      
    const currentValidationErrors: string[] = [];
    let shouldSwitchToPatientTab = false;
    let shouldSwitchToPrescriptionTab = false;
    let shouldSwitchToProductsTab = false;

    // 1. Cart validation
    if (cart.length === 0) {
        currentValidationErrors.push('El carro de compras está vacío.');
    }

    // Stock availability check
    cart.forEach(cartItem => {
      // For backordered items, this check is skipped
      if (cartItem.isBackorder) return;

      if (cartItem.source === 'local' && cartItem.type !== 'Servicios') {
        let inventoryStock = 0;
        const flatInventoryItem = inventory.find(p => p.id === cartItem.id && p.branchId === branchId);
        if(flatInventoryItem) {
          inventoryStock = flatInventoryItem.stock;
        } else if (cartItem.sku.startsWith('GRID-') || cartItem.sku.startsWith('CL-GRID-')) {
          inventoryStock = cartItem.stock; 
        }

        if (cartItem.quantity > inventoryStock) {
          currentValidationErrors.push(`Stock insuficiente para "${cartItem.name}". Solicitado: ${cartItem.quantity}, Disponible: ${inventoryStock}.`);
          shouldSwitchToProductsTab = true;
        }
      }
    });

    // 2. Customer and Ophthalmologist validation
    const isPrescriptionPurchase = cart.some(item => item.type === 'Lentes' || item.type === 'Lentes de Contacto');

    // Customer is always mandatory for any sale
    if (!formData.patientName || !formData.patientRUT) {
        currentValidationErrors.push('Debe seleccionar o crear un cliente para registrar la venta.');
        shouldSwitchToPatientTab = true;
    }
    if (!formData.patientBirthDate) {
        currentValidationErrors.push('La fecha de nacimiento del paciente es obligatoria.');
        shouldSwitchToPatientTab = true;
    }

    // Ophthalmologist is mandatory only for prescription-related sales
    if (isPrescriptionPurchase && !formData.ophthalmologistId) {
        currentValidationErrors.push('Debe seleccionar un oftalmólogo para una venta de lentes con receta.');
        shouldSwitchToPrescriptionTab = true;
    }
    
    // NEW: Seller Validation
    if (!selectedSellerId) {
        currentValidationErrors.push('Debe seleccionar un vendedor responsable de la venta.');
    }
    
    // 3. Payment Validation
    if (isAbono) {
        const paid = parseFloat(amountPaid);
        if (isNaN(paid) || paid <= 0 || paid >= total) {
            currentValidationErrors.push('Para un abono, el monto pagado debe ser mayor que cero y menor que el total.');
        }
    } else if (!isQuote) { // Full Sale
        if (paymentMethod === 'Efectivo') {
            const paid = parseFloat(amountPaid);
            if(amountPaid.trim() === '') {
                currentValidationErrors.push('Para pago en efectivo, debe ingresar el monto recibido.');
            } else if (isNaN(paid) || paid < total) {
                currentValidationErrors.push('Para pago en efectivo, el monto recibido debe ser mayor o igual al total.');
            }
        }
    }


    // 4. Prescription and Lens validation (if lenses are in cart)
    const containsLenses = cart.some(item => item.type === 'Lentes');
    if (containsLenses && formData.prescriptionType === 'eyeglasses') {
        const { errors: prescriptionErrors } = validateAllPrescriptionValues(formData, getAge(formData.patientBirthDate), includeRightEye, includeLeftEye);
        if (prescriptionErrors.length > 0) {
            currentValidationErrors.push(...prescriptionErrors);
            shouldSwitchToPrescriptionTab = true;
        }

        // NEW RULE: Bifocal/Multifocal requires ADD > 0
        const { foco } = formData.stockLensDetails;
        const addValue = parseFloat(formData.add);
        if ((foco === 'Bifocal' || foco === 'Multifocal') && (isNaN(addValue) || addValue <= 0)) {
            currentValidationErrors.push('Para lentes Bifocales o Multifocales, debe ingresar un valor de Adición (ADD) mayor a 0 en la receta.');
            shouldSwitchToPrescriptionTab = true;
        }

        // Check for lens compatibility against the prescription
        cart.forEach(item => {
            if (item.type === 'Lentes' && item.source === 'supplier') { // Only check supplier lenses with old method
                const compatibility = checkLensCompatibility(item, formData);
                if (!compatibility.isCompatible) {
                    currentValidationErrors.push(`Lente "${item.name}" no es compatible. Razón: ${compatibility.reason}`);
                    shouldSwitchToProductsTab = true;
                }
            }
        });
    }

    // 5. Display errors if any
    if (currentValidationErrors.length > 0) {
        setValidationErrors(currentValidationErrors);
        if (shouldSwitchToPatientTab) {
            setActiveView('patient');
        } else if (shouldSwitchToPrescriptionTab) {
            setActiveView('prescription');
        } else if (shouldSwitchToProductsTab) {
            setActiveView('products');
        }
        return;
    }
    
    const pFloat = (val: string): number | undefined => val.trim() === '' ? undefined : parseFloat(val);
    const pInt = (val: string): number | undefined => val.trim() === '' ? undefined : parseInt(val, 10);
    const pPrisma = (val: string) => val === '' ? undefined : parseFloat(val);
    const pBase = (val: string) => val === '' ? undefined : val as Prescription['prismaBaseOD'];
    
    const ophthalmologist = ophthalmologists.find(op => op.id === formData.ophthalmologistId);

     const lensesInCart = cart.filter(item => item.type === 'Lentes' || item.type === 'Lentes de Contacto');

     const finalPrescription: Prescription = {
        id: (prescriptionToEdit as Prescription)?.id || `REC-${formatDateToString(new Date()).replace(/-/g, '')}-${String(Date.now()).slice(-4)}`,
        patientName: formData.patientName,
        patientRUT: formData.patientRUT,
        patientBirthDate: formData.patientBirthDate,
        date: formData.prescriptionDate,
        time: formData.prescriptionTime,
        ophthalmologistId: formData.ophthalmologistId,
        ophthalmologistName: ophthalmologist?.name || 'N/A',
        rightEye: { 
            sph: pFloat(formData.lejosOD.sph) ?? 0, 
            cyl: pFloat(formData.lejosOD.cyl) ?? 0, 
            axis: pInt(formData.lejosOD.axis) ?? 0
        },
        leftEye: { 
            sph: pFloat(formData.lejosOI.sph) ?? 0, 
            cyl: pFloat(formData.lejosOI.cyl) ?? 0, 
            axis: pInt(formData.lejosOI.axis) ?? 0 
        },
        add: pFloat(formData.add),
        add_int: formData.add_int ? pFloat(formData.add_int) : undefined,
        pdLejos: pFloat(formData.pdLejos),
        pdCerca: pFloat(formData.pdCerca),
        alturaOD: includeRightEye ? pFloat(formData.alturaOD) : undefined,
        alturaOI: includeLeftEye ? pFloat(formData.alturaOI) : undefined,
        prismaOD: includeRightEye ? pPrisma(formData.prismaOD) : undefined,
        prismaBaseOD: includeRightEye ? pBase(formData.prismaBaseOD) : undefined,
        prismaOI: includeLeftEye ? pPrisma(formData.prismaOI) : undefined,
        prismaBaseOI: includeLeftEye ? pBase(formData.prismaBaseOI) : undefined,
        observations: formData.observations,
        convenio: formData.convenio,
        branchId: branchId,
        tenantId: tenantId!,
        prescriptionType: formData.prescriptionType as 'eyeglasses' | 'contactLenses' | undefined,
        stockLensDetails: formData.prescriptionType === 'eyeglasses' ? formData.stockLensDetails : undefined,
        contactLensDetails: formData.prescriptionType === 'contactLenses' ? formData.contactLensDetails : undefined,
        selectedLenses: lensesInCart,
     };
     
    const customerDetails = selectedCustomer || { id: `cust-${Date.now()}`, name: formData.patientName, rut: formData.patientRUT, birthDate: formData.patientBirthDate, email: '', phone: '' };

    // Find selected seller
    const seller = users.find(u => u.id.toString() === selectedSellerId);
    const finalSellerName = seller ? seller.name : currentUser.name;

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 30);

    // Sale Logic Calculations
    let finalAmountPaid: number | undefined;
    let changeGiven: number | undefined;
    let balanceDue: number | undefined;

    if (isAbono) {
        const paid = parseFloat(amountPaid);
        if (!isNaN(paid) && paid < total && paid > 0) {
            finalAmountPaid = paid;
            balanceDue = total - paid;
        }
        changeGiven = 0; // No change for down payments
    } else { // Full sale
        if (paymentMethod === 'Efectivo') {
            const paid = parseFloat(amountPaid);
            finalAmountPaid = paid; // The amount received from customer
            if (!isNaN(paid) && paid >= total) {
                changeGiven = paid - total;
            }
        } else { // Card or transfer
            finalAmountPaid = total;
        }
    }

    // Generate ID for display
    const tempId = isQuote 
        ? `QT-${Date.now().toString().slice(-6)}` 
        : `sale-${formatDateToString(new Date()).replace(/-/g, '')}-${String(Date.now()).slice(-6)}`;

    const summaryPayload = {
        isQuote,
        isAbono,
        customer: customerDetails,
        cart,
        total,
        prescription: finalPrescription,
        paymentMethod,
        amountPaid: finalAmountPaid,
        balanceDue,
        changeGiven,
        labNotes,
        originatingQuoteId,
        sellerName: finalSellerName,
        tempId,
        expiryDate: isQuote ? expiryDate.toISOString().split('T')[0] : undefined
    };

    setSummaryData(summaryPayload);
    setIsSummaryModalOpen(true);
  };

  const handleConfirmSummary = () => {
    setIsSummaryModalOpen(false);
    const data = summaryData;
    
    if (data.isQuote) {
        const newQuote: Quote = {
            id: `QT-${Date.now().toString().slice(-6)}`,
            customerId: data.customer.id!,
            customerName: data.customer.name,
            date: new Date().toISOString().split('T')[0],
            time: new Date().toTimeString().slice(0, 5),
            expiryDate: data.expiryDate,
            items: data.cart,
            total: data.total,
            prescriptionId: data.prescription.id,
            status: 'Enviado',
            branchId,
            userId: currentUser.id,
            userName: currentUser.name,
            tenantId: tenantId!,
        };
        onQuoteComplete(newQuote, data.prescription);
        alert('Cotización guardada exitosamente.');
        resetPOSState();
    } else {
        const saleData = {
            customer: data.customer,
            cart: data.cart,
            total: data.total,
            prescription: data.prescription,
            paymentMethod: data.paymentMethod,
            amountPaid: data.amountPaid,
            changeGiven: data.changeGiven,
            balanceDue: data.balanceDue,
            labNotes: data.labNotes,
            originatingQuoteId: data.originatingQuoteId,
            sellerName: data.sellerName,
            tempId: data.tempId
        };

        finalizeSaleDirectly(saleData);
    }
  };

  const handleImageUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
          try {
              const base64Image = (reader.result as string).split(',')[1];
              setIsExtracting(true);
              setExtractionStatus(null);
              
              const extractedData = await extractPrescriptionFromImage(base64Image);

              setFormData(prev => {
                  const s = (v: number | null | undefined) => (v === null || v === undefined) ? '' : String(v);
                  
                  return {
                      ...prev,
                      lejosOD: {
                          sph: s(extractedData.rightEye?.sph),
                          cyl: s(extractedData.rightEye?.cyl),
                          axis: s(extractedData.rightEye?.axis),
                      },
                      lejosOI: {
                          sph: s(extractedData.leftEye?.sph),
                          cyl: s(extractedData.leftEye?.cyl),
                          axis: s(extractedData.leftEye?.axis),
                      },
                      add: s(extractedData.add),
                  };
              });
              
              setExtractionStatus({ message: '¡Receta extraída! Por favor, revise y confirme los valores.', type: 'success' });
          } catch (error) {
              const errorMessage = error instanceof Error ? error.message : "Ocurrió un error desconocido.";
              setExtractionStatus({ message: errorMessage, type: 'error' });
          } finally {
              setIsExtracting(false);
              // Reset file input value to allow re-uploading the same file
              if (event.target) {
                  event.target.value = '';
              }
          }
      };
  };

  const handleAnalyzeWithGemini = async () => {
    setIsLoadingAI(true);
    setAiAnalysis(null);
    const pFloat = (val: string) => val === '' ? 0 : parseFloat(val);
    const pInt = (val: string) => val === '' ? 0 : parseInt(val, 10);
    const pPrisma = (val: string) => val === '' ? undefined : parseFloat(val);
    const pBase = (val: string) => val === '' ? undefined : val as Prescription['prismaBaseOD'];
    
    const ophthalmologist = ophthalmologists.find(op => op.id === formData.ophthalmologistId);

     const finalPrescription: Prescription = {
        id: (prescriptionToEdit as Prescription)?.id || `rx-${Date.now()}`,
        patientName: formData.patientName,
        patientRUT: formData.patientRUT,
        patientBirthDate: formData.patientBirthDate,
        date: formData.prescriptionDate,
        time: formData.prescriptionTime,
        ophthalmologistId: formData.ophthalmologistId,
        ophthalmologistName: ophthalmologist?.name || 'N/A',
        rightEye: { 
            sph: pFloat(formData.lejosOD.sph), 
            cyl: pFloat(formData.lejosOD.cyl), 
            axis: pInt(formData.lejosOD.axis) 
        },
        leftEye: { 
            sph: pFloat(formData.lejosOI.sph), 
            cyl: pFloat(formData.lejosOI.cyl), 
            axis: pInt(formData.lejosOI.axis)
        },
        add: pFloat(formData.add),
        add_int: formData.add_int ? pFloat(formData.add_int) : undefined,
        pdLejos: pFloat(formData.pdLejos),
        pdCerca: pFloat(formData.pdCerca),
        alturaOD: includeRightEye ? pFloat(formData.alturaOD) : undefined,
        alturaOI: includeLeftEye ? pFloat(formData.alturaOI) : undefined,
        prismaOD: includeRightEye ? pPrisma(formData.prismaOD) : undefined,
        prismaBaseOD: includeRightEye ? pBase(formData.prismaBaseOD) : undefined,
        prismaOI: includeLeftEye ? pPrisma(formData.prismaOI) : undefined,
        prismaBaseOI: includeLeftEye ? pBase(formData.prismaBaseOI) : undefined,
        observations: formData.observations,
        convenio: formData.convenio,
        branchId: branchId,
        tenantId: tenantId!,
        prescriptionType: formData.prescriptionType as 'eyeglasses' | 'contactLenses' | undefined,
        stockLensDetails: formData.prescriptionType === 'eyeglasses' ? formData.stockLensDetails : undefined,
        contactLensDetails: formData.prescriptionType === 'contactLenses' ? formData.contactLensDetails : undefined,
     };
    try {
      const analysis = await analyzePrescriptionWithGemini(finalPrescription);
      setAiAnalysis(analysis);
      setIsAiModalOpen(true);
    } catch (error) {
      console.error(error);
      alert("Error al obtener el análisis de la IA. Verifique la clave de API y la conexión.");
    } finally {
      setIsLoadingAI(false);
    }
  };
  
  const changeGiven = useMemo(() => {
        if (isAbono || paymentMethod !== 'Efectivo' || !amountPaid) return 0;
        const paid = parseFloat(amountPaid);
        if (isNaN(paid) || paid < total) return 0;
        return paid - total;
  }, [isAbono, paymentMethod, amountPaid, total]);

  const balanceDue = useMemo(() => {
    if (!isAbono || !amountPaid) return 0;
    const paid = parseFloat(amountPaid);
    if (isNaN(paid) || paid >= total || paid <= 0) return 0;
    return total - paid;
  }, [isAbono, amountPaid, total]);

  const topCustomers = useMemo(() => {
    return [...customers]
        .sort((a, b) => new Date(b.lastVisit).getTime() - new Date(a.lastVisit).getTime())
        .slice(0, 5);
  }, [customers]);

  const summarySearchedCustomers = useMemo(() => {
    if (!customerSearchInput) return [];
    const searchTerm = customerSearchInput.toLowerCase();
    const cleanedSearchTerm = searchTerm.replace(/[.-]/g, '');

    return customers.filter((c: Customer) =>
        c.name.toLowerCase().includes(searchTerm) ||
        c.rut.replace(/[.-]/g, '').includes(cleanedSearchTerm) ||
        (c.phone && c.phone.replace(/[^0-9]/g, '').includes(cleanedSearchTerm.replace(/[^0-9]/g, '')))
    ).slice(0, 5);
  }, [customerSearchInput, customers]);

  const handleDateChange = (date: Date | null, field: 'prescriptionDate' | 'patientBirthDate') => {
    handleFormChange({ target: { name: field, value: formatDateToString(date) } } as any);
  };
  
    const handleOpenNewCustomerModal = () => {
        setIsNewCustomerModalOpen(true);
    };

    const handleCustomerCreated = (newCustomer: Customer) => {
        setCustomers(prev => [newCustomer, ...prev]);
        setSelectedCustomer(newCustomer);
        setIsNewCustomerModalOpen(false);
        setCustomerSearchInput('');
    };
    
    const handleNewOphthalmologistFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;

        if (name === "specialty" && value === "add_new") {
            const newSpecialty = prompt("Ingrese el nombre de la nueva especialidad:");
            if (newSpecialty && !specialtyOptions.includes(newSpecialty)) {
                setSpecialtyOptions(prev => [...prev, newSpecialty]);
                setNewOphthalmologistForm(prev => ({...prev, specialty: newSpecialty}));
            } else {
                e.target.value = newOphthalmologistForm.specialty || '';
            }
            return;
        }

        setNewOphthalmologistForm(prev => ({...prev, [name]: value}));
    };

    const handleCreateOphthalmologist = () => {
        if (!newOphthalmologistForm.name.trim() || !newOphthalmologistForm.rut.trim()) {
            alert("El nombre y el RUT del oftalmólogo son obligatorios.");
            return;
        }
        const newOp: Ophthalmologist = {
            id: `op-${Date.now()}`,
            name: newOphthalmologistForm.name.trim(),
            rut: newOphthalmologistForm.rut.trim(),
            specialty: newOphthalmologistForm.specialty,
            phone: newOphthalmologistForm.phone,
            insurance: newOphthalmologistForm.insurance,
            medicalCenter: newOphthalmologistForm.medicalCenter,
            observations: newOphthalmologistForm.observations,
        };
        setOphthalmologists(prev => [newOp, ...prev]);
        setFormData(prev => ({ ...prev, ophthalmologistId: newOp.id }));
        setIsNewOphthalmologistModalOpen(false);
        setNewOphthalmologistForm(emptyNewOphthalmologist);
    };

    // --- Cart Handlers ---
    
    const generateLabOrderEmail = useCallback((lens: InventoryProduct, prescription: typeof formData, supplier: Supplier, quantity: number, cart: CartItem[]) => {
        const patientName = prescription.patientName || 'Paciente sin nombre';
        const to = supplier.email;
        const subject = `Nueva Orden de Taller para: ${patientName}`;
        
        const pFloat = (val: string) => val === '' ? NaN : parseFloat(val);
        const pInt = (val: string) => val === '' ? NaN : parseInt(val, 10);

        const frameInCart = cart.find(item => item.type === 'Armazones');

        // --- Transposition Calculation ---
        const sphOD = pFloat(prescription.lejosOD.sph);
        const cylOD = pFloat(prescription.lejosOD.cyl);
        const axisOD = pInt(prescription.lejosOD.axis);
        const transposedOD = !isNaN(sphOD) && !isNaN(cylOD) && !isNaN(axisOD) 
            ? transpose({ sphere: sphOD, cylinder: cylOD, axis: axisOD }) 
            : null;

        const sphOI = pFloat(prescription.lejosOI.sph);
        const cylOI = pFloat(prescription.lejosOI.cyl);
        const axisOI = pInt(prescription.lejosOI.axis);
        const transposedOI = !isNaN(sphOI) && !isNaN(cylOI) && !isNaN(axisOI) 
            ? transpose({ sphere: sphOI, cylinder: cylOI, axis: axisOI }) 
            : null;

        const rxToString = (
            eye: 'OD' | 'OI', 
            data: { sph: string, cyl: string, axis: string },
            transposedData: { sphere: number, cylinder: number, axis?: number } | null
        ) => {
            const originalRx = `${eye}: ${data.sph || '0.00'} / ${data.cyl || '0.00'} / ${data.axis || '0'}°`;
            if (transposedData && parseFloat(data.cyl) !== 0) {
                 const transposedRx = `(Transp: ${transposedData.sphere.toFixed(2)} / ${transposedData.cylinder.toFixed(2)} / ${transposedData.axis ?? 0}°)`
                 return `${originalRx} ${transposedRx}`;
            }
            return originalRx;
        };

        const bodyLines = [
            `Hola ${supplier.name},`,
            '',
            'Por favor, procesar la siguiente orden de taller:',
            '',
            '*DATOS DEL PACIENTE:*',
            `- Nombre: ${patientName}`,
            `- RUT: ${prescription.patientRUT || 'N/A'}`,
            '',
            '*PRODUCTO SOLICITADO:*',
            `- Cristal: ${lens.name}`,
            `- SKU: ${lens.sku}`,
            `- Cantidad: ${quantity} (${quantity === 2 ? 'Par' : 'Unidad'})`,
            '',
            '*INSTRUCCIONES DE MONTAJE:*',
            (frameInCart && frameInCart.source === 'supplier')
                ? `- Armazón: ${frameInCart.name} (SKU: ${frameInCart.sku})\n- Por favor, biselar y montar los cristales en este armazón.`
                : '- Solo fabricación de cristales (sin montaje).',
            '',
            '*RECETA DE FABRICACIÓN:*',
            `- ${rxToString('OD', prescription.lejosOD, transposedOD)}`,
            `- ${rxToString('OI', prescription.lejosOI, transposedOI)}`,
            `- Adición: ${prescription.add || 'N/A'}`,
            `- DP Lejos: ${prescription.pdLejos} mm`,
            `- DP Cerca: ${prescription.pdCerca} mm`,
            `- Altura OD: ${prescription.alturaOD} mm`,
            `- Altura OI: ${prescription.alturaOI} mm`,
            `- Prisma OD: ${prescription.prismaOD ? `${prescription.prismaOD}Δ Base ${prescription.prismaBaseOD}` : 'No aplica'}`,
            `- Prisma OI: ${prescription.prismaOI ? `${prescription.prismaOI}Δ Base ${prescription.prismaBaseOI}` : 'No aplica'}`,
            '',
            '-----------------------------------------',
            '*INSTRUCCIONES PARA EL TALLER (IMPORTANTE):*',
            '-----------------------------------------',
            labNotes || prescription.observations || 'Sin instrucciones especiales.',
            '-----------------------------------------',
            '',
            'Gracias,',
            'Bono Ópticas'
        ];
        
        setLabOrderModalData({ to, subject, body: bodyLines.join('\n') });
    }, [labNotes]);


    const addToCart = useCallback(async (product: InventoryProduct) => {
        let calculatedPrice: number | undefined;
        
        if (product.type === 'Lentes' && product.source === 'supplier') {
            if (typeof product.price === 'object') {
                 const priceFromMatrix = 0; // Placeholder for complex matrix calculation if needed
                 if (priceFromMatrix === 0) {
                    alert(`No se pudo determinar el precio para el lente "${product.name}" con la receta actual. Revise el rango.`);
                    return;
                }
                calculatedPrice = priceFromMatrix;
            }
        }

        setCart((prevCart: CartItem[]) => {
            const existingItem = prevCart.find(item => item.id === product.id);
            if (existingItem) {
                return prevCart.map(item =>
                    item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            }
            
            const isBackorder = product.stock <= 0 && product.type !== 'Servicios';
            return [...prevCart, { ...product, quantity: 1, calculatedPrice, isBackorder }];
        });
    }, [formData]);
    
    // Updated Logic for Price Check
    const performPriceCheck = (query: string) => {
        const foundProduct = inventory.find(p => p.sku === query || p.name.toLowerCase().includes(query.toLowerCase()));
        
        if (foundProduct) {
            // Find stock in other branches (Mock logic: Assuming other inventory items with same SKU but different branchId exist)
            // In the mock data, inventory is flat. We filter by SKU.
            // Assuming branchId is passed as prop 'branchId' for current branch.
            const centralStock = inventory
                .filter(p => p.sku === foundProduct.sku && p.branchId !== branchId)
                .reduce((sum, p) => sum + p.stock, 0);

            setPriceCheckResult({ product: foundProduct, centralStock });

            // Logic for Related Frames (Same Brand/Model)
            if (foundProduct.type === 'Armazones') {
                // Heuristic: Name usually is "Armazón Brand Model Color".
                // We split by space. We remove the last word (likely color) and search for items starting with the rest.
                const nameParts = foundProduct.name.split(' ');
                if (nameParts.length > 2) {
                    const baseName = nameParts.slice(0, -1).join(' ').toLowerCase();
                    const related = inventory.filter(p => 
                        p.type === 'Armazones' &&
                        p.id !== foundProduct.id &&
                        p.name.toLowerCase().startsWith(baseName)
                    );
                    setRelatedFrames(related);
                } else {
                    setRelatedFrames([]);
                }
            } else {
                setRelatedFrames([]);
            }
        } else {
            alert('Producto no encontrado.');
            setPriceCheckResult(null);
            setRelatedFrames([]);
        }
    };

    const handleScanSuccess = (decodedText: string) => {
        setScanError(null);
        if (scanContext === 'check') {
            setPriceCheckQuery(decodedText);
            performPriceCheck(decodedText);
            setIsScannerOpen(false);
        } else {
            const product = inventory.find((p:InventoryProduct) => p.sku === decodedText);
            if (product) {
                addToCart(product);
                setIsScannerOpen(false);
            } else {
                setScanError(`Producto con SKU "${decodedText}" no encontrado.`);
            }
        }
    };
    
    const removeFromCart = (productId: string) => {
        setCart((prevCart: CartItem[]) => prevCart.filter(item => item.id !== productId));
    };

    const updateQuantity = (productId: string, quantity: number) => {
        if (quantity < 1) {
            removeFromCart(productId);
            return;
        }
        setCart((prevCart: CartItem[]) =>
            prevCart.map(item => item.id === productId ? { ...item, quantity } : item)
        );
    };
    
    const handleCopy = (text: string, field: 'to' | 'subject' | 'body') => {
        navigator.clipboard.writeText(text);
        setCopiedState(field);
        setTimeout(() => setCopiedState(null), 2000);
    };

    const handleGenerateLabOrder = () => {
        const lens = cart.find(item => item.type === 'Lentes' && item.source === 'supplier');
        if (!lens) {
            alert("No se encontró un lente de proveedor en el carro para generar la orden.");
            return;
        }

        const supplier = suppliers.find(s => s.name === lens.supplier);
        if (!supplier) {
            alert(`Error: No se encontró el proveedor "${lens.supplier}" para enviar la orden.`);
            return;
        }
        
        const quantity = (includeRightEye ? 1 : 0) + (includeLeftEye ? 1 : 0);
        if(quantity === 0) {
            alert("No se ha seleccionado ningún ojo en la receta para la orden de taller.");
            return;
        }

        generateLabOrderEmail(lens, formData, supplier, quantity, cart);
    };

    const numericGridInputClass = "w-full bg-transparent text-center focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-md py-1.5 pl-2 text-sm text-gray-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors";
    const numericFieldInputClass = "block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-base transition bg-white hover:bg-gray-50 text-gray-900 px-4 py-3";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-[calc(100vh-10rem)]">
      {/* --- Left Column (Workspace) --- */}
      <div className="lg:col-span-3 flex flex-col gap-4">
        <Card className="!p-1 flex-shrink-0">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setActiveView('patient')}
              className={`w-1/4 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeView === 'patient' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-200'}`}
              style={activeView === 'patient' ? { backgroundColor: themeColor } : {}}
            >
              <i className="fa-solid fa-user mr-2"></i> Paciente
            </button>
            <button
              onClick={() => setActiveView('prescription')}
              className={`w-1/4 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeView === 'prescription' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-200'}`}
              style={activeView === 'prescription' ? { backgroundColor: themeColor } : {}}
            >
              <i className="fa-solid fa-file-prescription mr-2"></i> Receta
            </button>
            <button
              onClick={() => setActiveView('products')}
              className={`w-1/4 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeView === 'products' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-200'}`}
              style={activeView === 'products' ? { backgroundColor: themeColor } : {}}
            >
              <i className="fa-solid fa-boxes-stacked mr-2"></i> Productos
            </button>
            <button
                onClick={() => setActiveView('priceCheck')}
                className={`w-1/4 p-2 rounded-md font-semibold text-center transition-all duration-300 ${activeView === 'priceCheck' ? 'text-white shadow' : 'text-gray-600 hover:bg-gray-200'}`}
                style={activeView === 'priceCheck' ? { backgroundColor: themeColor } : {}}
            >
                <i className="fa-solid fa-tag mr-2"></i> Precios
            </button>
          </div>
        </Card>
        
        <div className="flex-grow h-0"> {/* Wrapper for scrolling content */}
            <div className="h-full overflow-y-auto pr-2">
                {activeView === 'patient' && (
                    <Card title="Información del Paciente y Atención">
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                                <div>
                                    <h4 className="font-semibold text-gray-500 uppercase tracking-wider text-sm mb-4">Datos Personales</h4>
                                    <div className="space-y-3 bg-gray-50 p-4 rounded-lg border">
                                        <PatientDataRow label="Nombre" value={formData.patientName || 'Seleccione Cliente'}/>
                                        <PatientDataRow label="RUT" value={formData.patientRUT || '-'}/>
                                        <PatientDataRow label="Edad" value={patientAge ? `${patientAge} años` : '-'}/>
                                        {selectedCustomer?.email && <PatientDataRow label="Email" value={selectedCustomer.email}/>}
                                        {selectedCustomer?.phone && <PatientDataRow label="Teléfono" value={selectedCustomer.phone}/>}
                                    </div>
                                    {!formData.patientName && (
                                         <p className="text-sm text-yellow-600 mt-2"><i className="fa-solid fa-arrow-right"></i> Seleccione un cliente en el panel derecho.</p>
                                    )}
                                </div>
                                <div>
                                    <h4 className="font-semibold text-gray-500 uppercase tracking-wider text-sm mb-4">Datos de la Atención</h4>
                                    <div className="space-y-4">
                                         <div className="grid grid-cols-2 gap-4">
                                             <DatePickerInput
                                                 label="Fecha"
                                                 selected={parseDateString(formData.prescriptionDate)}
                                                 onChange={(date) => handleDateChange(date, 'prescriptionDate')}
                                                 maxDate={new Date()}
                                             />
                                             <Input
                                                 label="Hora"
                                                 name="prescriptionTime"
                                                 type="time"
                                                 value={formData.prescriptionTime}
                                                 onChange={handleFormChange}
                                             />
                                         </div>
                                         <Input label="Convenio / Operativo" name="convenio" value={formData.convenio} onChange={handleFormChange} placeholder="Ej: Operativo Municipal, Convenio Empresa..."/>
                                    </div>
                                </div>
                            </div>
                            
                            <div className="mt-6 flex justify-end animate-fade-in">
                                <Button
                                    onClick={() => setActiveView('prescription')}
                                    themeColor={themeColor}
                                    size="lg"
                                    disabled={!formData.patientName}
                                >
                                    Ir a Receta <i className="fa-solid fa-arrow-right ml-2"></i>
                                </Button>
                            </div>
                        </div>
                    </Card>
                )}

                {activeView === 'prescription' && (
                    <Card 
                        title={`Receta Óptica ${((prescriptionToEdit as Prescription)?.id ? `/ ${(prescriptionToEdit as Prescription)?.id}` : '')}`}
                        actions={
                            <>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileSelected}
                                    accept="image/*"
                                    className="hidden"
                                    disabled={isExtracting}
                                />
                                <Button
                                    onClick={handleImageUploadClick}
                                    themeColor={themeColor}
                                    variant="ghost"
                                    isLoading={isExtracting}
                                    disabled={isExtracting}
                                >
                                    <i className="fa-solid fa-camera-retro mr-2"></i>
                                    {isExtracting ? 'Analizando...' : 'Cargar Imagen'}
                                </Button>
                            </>
                        }
                    >
                        <div className="space-y-6">
                             {extractionStatus && (
                                <div 
                                    className={`p-3 rounded-md flex justify-between items-center animate-fade-in ${extractionStatus.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}
                                >
                                    <p className="font-medium text-sm">
                                        {extractionStatus.type === 'success' ? <i className="fa-solid fa-check-circle mr-2"></i> : <i className="fa-solid fa-times-circle mr-2"></i>}
                                        {extractionStatus.message}
                                    </p>
                                    <button onClick={() => setExtractionStatus(null)} className="font-bold text-lg">&times;</button>
                                </div>
                            )}
                            
                            <div className="pb-4 border-b">
                                <label htmlFor="ophthalmologistId" className="block text-base font-medium text-gray-600 mb-1">Oftalmólogo</label>
                                <div className="relative">
                                    <i className="fa-solid fa-user-doctor text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                                    <select 
                                    id="ophthalmologistId"
                                    name="ophthalmologistId" 
                                    value={formData.ophthalmologistId} 
                                    onChange={handleFormChange} 
                                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 pl-10 pr-10 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                                    style={{
                                        backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                                        backgroundPosition: 'right 0.75rem center',
                                        backgroundSize: '1.25em 1.25em',
                                        backgroundRepeat: 'no-repeat',
                                        '--tw-ring-color': themeColor,
                                    } as any}
                                    >
                                        <option value="add_new" style={{ color: themeColor, fontWeight: 'bold' }}>+ Añadir Nuevo Oftalmólogo</option>
                                        <option value="">Seleccione un doctor...</option>
                                        {ophthalmologists.map((op: Ophthalmologist) => <option key={op.id} value={op.id}>{`${op.name} (RUT: ${op.rut})`}</option>)}
                                    </select>
                                </div>
                            </div>
                            
                            {/* === RECETA ÓPTICA (NEW STRUCTURE) === */}
                            <fieldset>
                                <legend className="text-xl font-bold text-gray-800 mb-3">Valores de Receta</legend>
                                
                                 <div className="mb-4 border-b">
                                    <nav className="-mb-px flex space-x-6">
                                        <button onClick={() => setFormData(p => ({...p, prescriptionType: 'eyeglasses'}))} className={`whitespace-nowrap pb-3 px-1 border-b-2 font-medium text-base transition-colors ${formData.prescriptionType === 'eyeglasses' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>Cristales Stock</button>
                                        <button onClick={() => setFormData(p => ({...p, prescriptionType: 'contactLenses'}))} className={`whitespace-nowrap pb-3 px-1 border-b-2 font-medium text-base transition-colors ${formData.prescriptionType === 'contactLenses' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}>Lentes de Contacto</button>
                                    </nav>
                                </div>
                                
                                {formData.prescriptionType === 'eyeglasses' && (
                                    <div className="space-y-6 animate-fade-in">
                                        {/* Visión de Lejos */}
                                        <div className="p-4 bg-gray-50 rounded-lg border space-y-3">
                                            <div className="flex justify-between items-end gap-4">
                                                <h4 className="font-bold text-gray-700 text-lg">Visión de Lejos</h4>
                                                <div className="w-48">
                                                    <label className="block text-base font-medium text-gray-600 mb-1">DP Lejos (mm)</label>
                                                    <StepperInput className={numericFieldInputClass} name="pdLejos" value={formData.pdLejos} onChange={handleFormChange} placeholder="63" step={0.5} min={40} max={80} error={fieldErrors.pdLejos}/>
                                                </div>
                                            </div>
                                            {/* Headers */}
                                            <div className="grid grid-cols-[auto_repeat(6,1fr)] items-center gap-2 px-2 text-center font-semibold text-xs text-gray-500">
                                                <span className="text-left">Ojo</span>
                                                <span>Esfera</span>
                                                <span>Cilindro</span>
                                                <span>Eje</span>
                                                <span>Altura (mm)</span>
                                                <span>Prisma (Δ)</span>
                                                <span className="pr-2">Base Prisma</span>
                                            </div>
                                            {/* OD Row */}
                                            <div className="grid grid-cols-[auto_repeat(6,1fr)] items-start gap-2 p-1 rounded-md bg-white border">
                                                <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm pt-2">
                                                    <input type="checkbox" checked={includeRightEye} onChange={e => handleToggleEye('right', e.target.checked)} className="h-4 w-4 rounded" style={{accentColor: themeColor}}/>
                                                    <label>OD</label>
                                                </div>
                                                <StepperInput className={numericGridInputClass} name="lejosOD.sph" value={formData.lejosOD.sph} onChange={handleFormChange} disabled={!includeRightEye} placeholder="0.00" step={0.25} min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} error={fieldErrors.lejosOD.sph} />
                                                <StepperInput className={numericGridInputClass} name="lejosOD.cyl" value={formData.lejosOD.cyl} onChange={handleFormChange} disabled={!includeRightEye} placeholder="0.00" step={0.25} min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} error={fieldErrors.lejosOD.cyl} />
                                                <StepperInput className={numericGridInputClass} name="lejosOD.axis" value={formData.lejosOD.axis} onChange={handleFormChange} disabled={!includeRightEye || !formData.lejosOD.cyl || parseFloat(formData.lejosOD.cyl) === 0} placeholder="0-180" step={1} min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} error={fieldErrors.lejosOD.axis}/>
                                                <StepperInput className={numericGridInputClass} name="alturaOD" value={formData.alturaOD} onChange={handleFormChange} placeholder="18" step={0.5} min={10} max={35} disabled={!includeRightEye} error={fieldErrors.alturaOD}/>
                                                <StepperInput className={numericGridInputClass} name="prismaOD" value={formData.prismaOD} onChange={handleFormChange} placeholder="Δ" step={0.25} min={0} max={10} disabled={!includeRightEye}/>
                                                <select name="prismaBaseOD" value={formData.prismaBaseOD} onChange={handleFormChange} disabled={!includeRightEye || !formData.prismaOD}
                                                    className="w-full bg-transparent text-center focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-md py-1.5 px-1 text-sm text-gray-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors appearance-none"
                                                    style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.2rem center', backgroundSize: '1em 1em', backgroundRepeat: 'no-repeat' }}>
                                                    <option>Nasal</option><option>Temporal</option><option>Superior</option><option>Inferior</option>
                                                </select>
                                            </div>
                                            {/* OI Row */}
                                            <div className="grid grid-cols-[auto_repeat(6,1fr)] items-start gap-2 p-1 rounded-md bg-white border">
                                                <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm pt-2">
                                                    <input type="checkbox" checked={includeLeftEye} onChange={e => handleToggleEye('left', e.target.checked)} className="h-4 w-4 rounded" style={{accentColor: themeColor}}/>
                                                    <label>OI</label>
                                                </div>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.sph" value={formData.lejosOI.sph} onChange={handleFormChange} disabled={!includeLeftEye} placeholder="0.00" step={0.25} min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} error={fieldErrors.lejosOI.sph}/>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.cyl" value={formData.lejosOI.cyl} onChange={handleFormChange} disabled={!includeLeftEye} placeholder="0.00" step={0.25} min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} error={fieldErrors.lejosOI.cyl}/>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.axis" value={formData.lejosOI.axis} onChange={handleFormChange} disabled={!includeLeftEye || !formData.lejosOI.cyl || parseFloat(formData.lejosOI.cyl) === 0} placeholder="0-180" step={1} min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} error={fieldErrors.lejosOI.axis}/>
                                                <StepperInput className={numericGridInputClass} name="alturaOI" value={formData.alturaOI} onChange={handleFormChange} placeholder="18" step={0.5} min={10} max={35} disabled={!includeLeftEye} error={fieldErrors.alturaOI}/>
                                                <StepperInput className={numericGridInputClass} name="prismaOI" value={formData.prismaOI} onChange={handleFormChange} placeholder="Δ" step={0.25} min={0} max={10} disabled={!includeLeftEye}/>
                                                 <select name="prismaBaseOI" value={formData.prismaBaseOI} onChange={handleFormChange} disabled={!includeLeftEye || !formData.prismaOI}
                                                    className="w-full bg-transparent text-center focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-md py-1.5 px-1 text-sm text-gray-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors appearance-none"
                                                    style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236B7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.2rem center', backgroundSize: '1em 1em', backgroundRepeat: 'no-repeat' }}>
                                                    <option>Nasal</option><option>Temporal</option><option>Superior</option><option>Inferior</option>
                                                </select>
                                            </div>
                                        </div>
                                        
                                        {/* Visión de Cerca y Adiciones */}
                                        <div className="p-4 bg-gray-50 rounded-lg border space-y-3">
                                            <h4 className="font-bold text-gray-700 text-lg">Visión de Cerca y Adiciones</h4>
                                            <div className="grid grid-cols-2 gap-4">
                                                 <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">ADD (Lejos/Cerca)</label>
                                                    <StepperInput className={numericFieldInputClass} name="add" value={formData.add} onChange={handleFormChange} placeholder="+0.00" step={0.25} min={0} max={4} error={fieldErrors.add}/>
                                                </div>
                                                <div>
                                                     <label className="flex items-center gap-2 mb-1 text-base font-medium text-gray-600">ADD Intermedio <InfoTooltip text="Adición Intermedia"/></label>
                                                    <StepperInput className={numericFieldInputClass} name="add_int" value={formData.add_int} onChange={handleFormChange} placeholder="+0.00" step={0.25} min={0} max={4}/>
                                                </div>
                                            </div>
                                            <div className="mt-2 pt-3 border-t">
                                                <div className="flex justify-between items-end gap-4 mb-2">
                                                    <h5 className="font-semibold text-gray-600">Receta de Cerca (Calculada)</h5>
                                                    <div className="w-48">
                                                        <label className="flex items-center gap-2 mb-1 text-base font-medium text-gray-600">DP Cerca (mm) <InfoTooltip text="Calculado automáticamente"/></label>
                                                        <StepperInput className={numericFieldInputClass} name="pdCerca" value={formData.pdCerca} onChange={handleFormChange} placeholder="61" step={0.5} min={38} max={78} disabled}/>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 px-2 text-center font-semibold text-xs text-gray-500">
                                                    <span className="text-left">Ojo</span>
                                                    <span>Esfera</span>
                                                    <span>Cilindro</span>
                                                    <span>Eje</span>
                                                </div>
                                                {/* Cerca OD Row */}
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 p-1 rounded-md bg-white border">
                                                    <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm"><label>OD</label></div>
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.sph" value={formData.cercaOD.sph} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.cyl" value={formData.cercaOD.cyl} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.axis" value={formData.cercaOD.axis} onChange={handleFormChange} disabled={true} />
                                                </div>
                                                {/* Cerca OI Row */}
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 p-1 rounded-md bg-white border">
                                                    <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm"><label>OI</label></div>
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.sph" value={formData.cercaOI.sph} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.cyl" value={formData.cercaOI.cyl} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.axis" value={formData.cercaOI.axis} onChange={handleFormChange} disabled={true} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                
                                {formData.prescriptionType === 'contactLenses' && (
                                    <div className="space-y-6 animate-fade-in">
                                        {/* Visión de Lejos */}
                                        <div className="p-4 bg-gray-50 rounded-lg border space-y-3">
                                            <h4 className="font-bold text-gray-700 text-lg">Visión de Lejos</h4>
                                            {/* Headers */}
                                            <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 px-2 text-center font-semibold text-xs text-gray-500">
                                                <span className="text-left">Ojo</span>
                                                <span>Esfera</span>
                                                <span>Cilindro</span>
                                                <span>Eje</span>
                                            </div>
                                            {/* OD Row */}
                                            <div className="grid grid-cols-[auto_repeat(3,1fr)] items-start gap-2 p-1 rounded-md bg-white border">
                                                <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm pt-2">
                                                    <input type="checkbox" checked={includeRightEye} onChange={e => handleToggleEye('right', e.target.checked)} className="h-4 w-4 rounded" style={{accentColor: themeColor}}/>
                                                    <label>OD</label>
                                                </div>
                                                <StepperInput className={numericGridInputClass} name="lejosOD.sph" value={formData.lejosOD.sph} onChange={handleFormChange} disabled={!includeRightEye} placeholder="0.00" step={0.25} min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} error={fieldErrors.lejosOD.sph} />
                                                <StepperInput className={numericGridInputClass} name="lejosOD.cyl" value={formData.lejosOD.cyl} onChange={handleFormChange} disabled={!includeRightEye} placeholder="0.00" step={0.25} min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} error={fieldErrors.lejosOD.cyl} />
                                                <StepperInput className={numericGridInputClass} name="lejosOD.axis" value={formData.lejosOD.axis} onChange={handleFormChange} disabled={!includeRightEye || !formData.lejosOD.cyl || parseFloat(formData.lejosOD.cyl) === 0} placeholder="0-180" step={1} min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} error={fieldErrors.lejosOD.axis}/>
                                            </div>
                                            {/* OI Row */}
                                            <div className="grid grid-cols-[auto_repeat(3,1fr)] items-start gap-2 p-1 rounded-md bg-white border">
                                                <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm pt-2">
                                                    <input type="checkbox" checked={includeLeftEye} onChange={e => handleToggleEye('left', e.target.checked)} className="h-4 w-4 rounded" style={{accentColor: themeColor}}/>
                                                    <label>OI</label>
                                                </div>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.sph" value={formData.lejosOI.sph} onChange={handleFormChange} disabled={!includeLeftEye} placeholder="0.00" step={0.25} min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} error={fieldErrors.lejosOI.sph}/>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.cyl" value={formData.lejosOI.cyl} onChange={handleFormChange} disabled={!includeLeftEye} placeholder="0.00" step={0.25} min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} error={fieldErrors.lejosOI.cyl}/>
                                                <StepperInput className={numericGridInputClass} name="lejosOI.axis" value={formData.lejosOI.axis} onChange={handleFormChange} disabled={!includeLeftEye || !formData.lejosOI.cyl || parseFloat(formData.lejosOI.cyl) === 0} placeholder="0-180" step={1} min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} error={fieldErrors.lejosOI.axis}/>
                                            </div>
                                        </div>

                                        {/* Visión de Cerca y Adiciones */}
                                        <div className="p-4 bg-gray-50 rounded-lg border space-y-3">
                                            <h4 className="font-bold text-gray-700 text-lg">Visión de Cerca y Adiciones</h4>
                                            <div className="grid grid-cols-2 gap-4">
                                                 <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">ADD (Lejos/Cerca)</label>
                                                    <StepperInput className={numericFieldInputClass} name="add" value={formData.add} onChange={handleFormChange} placeholder="+0.00" step={0.25} min={0} max={4} error={fieldErrors.add}/>
                                                </div>
                                                <div>
                                                     <label className="flex items-center gap-2 mb-1 text-base font-medium text-gray-600">ADD Intermedio <InfoTooltip text="Adición Intermedia"/></label>
                                                    <StepperInput className={numericFieldInputClass} name="add_int" value={formData.add_int} onChange={handleFormChange} placeholder="+0.00" step={0.25} min={0} max={4}/>
                                                </div>
                                            </div>
                                            <div className="mt-2 pt-3 border-t">
                                                <h5 className="font-semibold text-gray-600 mb-2">Receta de Cerca (Calculada)</h5>
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 px-2 text-center font-semibold text-xs text-gray-500">
                                                    <span className="text-left">Ojo</span>
                                                    <span>Esfera</span>
                                                    <span>Cilindro</span>
                                                    <span>Eje</span>
                                                </div>
                                                {/* Cerca OD Row */}
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 p-1 rounded-md bg-white border">
                                                    <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm"><label>OD</label></div>
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.sph" value={formData.cercaOD.sph} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.cyl" value={formData.cercaOD.cyl} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOD.axis" value={formData.cercaOD.axis} onChange={handleFormChange} disabled={true} />
                                                </div>
                                                {/* Cerca OI Row */}
                                                <div className="grid grid-cols-[auto_repeat(3,1fr)] items-center gap-2 p-1 rounded-md bg-white border">
                                                    <div className="flex items-center gap-2 font-bold text-gray-700 pl-2 text-sm"><label>OI</label></div>
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.sph" value={formData.cercaOI.sph} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.cyl" value={formData.cercaOI.cyl} onChange={handleFormChange} disabled={true} />
                                                    <StepperInput className={numericGridInputClass} name="cercaOI.axis" value={formData.cercaOI.axis} onChange={handleFormChange} disabled={true} />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Parámetros del Lente de Contacto */}
                                        <div className="p-4 bg-gray-50 rounded-lg border space-y-4">
                                            <h4 className="font-bold text-gray-700 text-lg">Parámetros del Lente de Contacto</h4>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
                                                <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">Foco</label>
                                                    <select name="contactLensDetails.foco" value={formData.contactLensDetails.foco} onChange={handleFormChange} className={numericFieldInputClass} >
                                                        <option>Monofocal</option><option>Bifocal</option><option>Multifocal</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">Material</label>
                                                    <select name="contactLensDetails.material" value={formData.contactLensDetails.material} onChange={handleFormChange} className={numericFieldInputClass} >
                                                        <option>Blando</option><option>Blando Tórico</option><option>Semi-Rígido</option>
                                                    </select>
                                                </div>
                                                <Input label="Adición" name="contactLensDetails.adicion" type="number" step="0.25" value={formData.contactLensDetails.adicion || ''} onChange={handleFormChange} placeholder="+1.75"/>
                                                <Input label="Diámetro (mm)" name="contactLensDetails.diametro" type="number" step="0.1" min="6" max="20" value={formData.contactLensDetails.diametro || ''} onChange={handleFormChange} placeholder="Ej: 14.2"/>
                                                <Input label="DK (perm. O₂)" name="contactLensDetails.dk" type="number" min="20" max="180" value={formData.contactLensDetails.dk || ''} onChange={handleFormChange} placeholder="20-180"/>
                                                <Input label="Curva Base (BC)" name="contactLensDetails.curvaBase" type="number" step="0.1" min="6" max="9" value={formData.contactLensDetails.curvaBase || ''} onChange={handleFormChange} placeholder="Ej: 8.6"/>
                                                <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">Marca</label>
                                                    <select name="contactLensDetails.marca" value={formData.contactLensDetails.marca} onChange={handleFormChange} className={numericFieldInputClass} >
                                                        <option>HK</option><option>Coopervision</option><option>Bausch & Lomb</option><option>Johnson & Johnson</option><option>Otra</option>
                                                    </select>
                                                </div>
                                                 <Input label="Nombre del Producto" name="contactLensDetails.nombreProducto" value={formData.contactLensDetails.nombreProducto || ''} onChange={handleFormChange} placeholder="Ej: Biofinity Toric"/>
                                                <div>
                                                    <label className="block text-base font-medium text-gray-600 mb-1">Color</label>
                                                    <select name="contactLensDetails.color" value={formData.contactLensDetails.color} onChange={handleFormChange} className={numericFieldInputClass} >
                                                        <option>Sin color</option><option>Tinte azul</option><option>Miel</option><option>Verde</option><option>Gris</option><option>Azul</option>
                                                    </select>
                                                </div>
                                                 <div className="md:col-span-3">
                                                    <label className="block text-base font-medium text-gray-600 mb-1">Tipo Especial</label>
                                                    <select name="contactLensDetails.especial" value={formData.contactLensDetails.especial || 'Ninguno'} onChange={handleFormChange} className={numericFieldInputClass} >
                                                        <option value="Ninguno">Ninguno / Estándar</option><option>Multicurvo</option><option>Escleral</option><option>Prótesis</option><option>Terapéutico</option>
                                                    </select>
                                                </div>
                                             </div>
                                         </div>
                                        {(lensStatusMessages.od || lensStatusMessages.oi) && (
                                            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2 animate-fade-in">
                                                {lensStatusMessages.od && <StatusPill type={lensStatusMessages.odType} message={lensStatusMessages.od} />}
                                                {lensStatusMessages.oi && <StatusPill type={lensStatusMessages.oiType} message={lensStatusMessages.oi} />}
                                            </div>
                                        )}
                                        {(lensPrices.od !== null || lensPrices.oi !== null) && (
                                            <div className="mt-6 animate-fade-in">
                                                <div className="p-4 border-2 border-dashed border-green-400 bg-green-50 rounded-lg text-center">
                                                    <p className="text-base font-semibold text-green-800">Valor del Lente de Contacto de Stock:</p>
                                                    <p className="text-4xl font-bold text-green-700 mt-1">
                                                        {formatCurrency((lensPrices.od ?? 0) + (lensPrices.oi ?? 0))}
                                                    </p>
                                                    <p className="text-sm text-green-600">
                                                        {lensPrices.od !== null && lensPrices.oi !== null ? '(Par)' : lensPrices.od !== null ? '(Ojo Derecho)' : '(Ojo Izquierdo)'}
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </fieldset>

                             {/* === OBSERVACIONES (NEW STYLING) === */}
                             <div className="p-4 border-l-4 border-yellow-400 bg-yellow-50 rounded-r-lg shadow-sm">
                                <h4 className="flex items-center gap-2 font-bold text-lg text-yellow-800 mb-2">
                                    <i className="fa-solid fa-lightbulb"></i>
                                    <span>Observaciones <span className="text-sm font-medium text-yellow-600">(Opcional)</span></span>
                                </h4>
                                <textarea
                                    id="observations"
                                    name="observations"
                                    value={formData.observations}
                                    onChange={handleFormChange}
                                    rows={3}
                                    className="block w-full bg-transparent border-0 focus:ring-0 text-gray-800 p-0 placeholder-yellow-600/70 text-base"
                                    placeholder="Ej: Paciente refiere sensibilidad a la luz. Considerar fotocromático o tinte. Antecedentes de ojo seco..."
                                ></textarea>
                            </div>
                           
                           {formData.prescriptionType === 'eyeglasses' && (
                            <div className="space-y-4">
                                <div className="p-4 border rounded-lg bg-gray-50 animate-fade-in">
                                    <CrystalDefinition
                                        filters={lensFiltersFromStockDetails(formData.stockLensDetails)}
                                        onFiltersChange={handleCrystalFiltersChange}
                                        filterOptions={gridFilterOptions}
                                        onAddFilterOption={handleAddFilterOption}
                                        canAddOptions={false}
                                    />
                                </div>
                                {(lensStatusMessages.od || lensStatusMessages.oi) && (
                                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-2 animate-fade-in">
                                        {lensStatusMessages.od && <StatusPill type={lensStatusMessages.odType} message={lensStatusMessages.od} />}
                                        {lensStatusMessages.oi && <StatusPill type={lensStatusMessages.oiType} message={lensStatusMessages.oi} />}
                                    </div>
                                )}
                                {(lensPrices.od !== null || lensPrices.oi !== null) && (
                                    <div className="mt-6 animate-fade-in">
                                        <div className="p-4 border-2 border-dashed border-green-400 bg-green-50 rounded-lg text-center">
                                            <p className="text-base font-semibold text-green-800">Valor del Cristal de Stock Seleccionado:</p>
                                            <p className="text-4xl font-bold text-green-700 mt-1">
                                                {formatCurrency((lensPrices.od ?? 0) + (lensPrices.oi ?? 0))}
                                            </p>
                                            <p className="text-sm text-green-600">
                                                {lensPrices.od !== null && lensPrices.oi !== null ? '(Par)' : lensPrices.od !== null ? '(Ojo Derecho)' : '(Ojo Izquierdo)'}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                           )}
                           
                           <FullPrescriptionAnalysis formData={formData} themeColor={themeColor} includeRightEye={includeRightEye} includeLeftEye={includeLeftEye} />

                           {prescriptionErrors.length === 0 && (
                               <div className="mt-6 flex justify-end animate-fade-in">
                                   <Button
                                       onClick={() => setActiveView('products')}
                                       themeColor={themeColor}
                                       size="lg"
                                   >
                                       Siguiente <i className="fa-solid fa-arrow-right ml-2"></i>
                                   </Button>
                               </div>
                           )}

                        </div>
                    </Card>
                )}
                {activeView === 'products' && (
                     <div className="space-y-4">
                        {(() => {
                            const supplierLensInCart = cart.find(item => item.type === 'Lentes' && item.source === 'supplier');
                            if (!supplierLensInCart) {
                                return null;
                            }

                            return (
                                <Card className="mb-4 bg-blue-50 border-blue-200 animate-fade-in">
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                                        <div>
                                            <h4 className="font-bold text-lg text-blue-800 flex items-center gap-2">
                                                <i className="fa-solid fa-truck"></i>
                                                Cristales a Pedido en Carro
                                            </h4>
                                            <p className="text-blue-700 mt-1">
                                                <span className="font-semibold">{supplierLensInCart.name}</span> (x{supplierLensInCart.quantity})
                                            </p>
                                            <p className="text-xs text-blue-600">
                                                Seleccione un armazón y luego genere la orden para el taller.
                                            </p>
                                        </div>
                                        <Button onClick={handleGenerateLabOrder} themeColor={themeColor} className="w-full sm:w-auto flex-shrink-0">
                                            <i className="fa-solid fa-envelope mr-2"></i>
                                            Generar Orden de Taller
                                        </Button>
                                    </div>
                                </Card>
                            );
                        })()}
                         <ProductCatalog 
                            inventory={inventory}
                            prescriptionData={formData}
                            onAddToCart={addToCart}
                            themeColor={themeColor}
                            setViewingImage={setViewingImage}
                            setIsScannerOpen={setIsScannerOpen}
                            setScanContext={setScanContext}
                         />
                         <fieldset className="p-4 border rounded-lg bg-yellow-50 border-yellow-300 space-y-2">
                            <legend className="text-lg font-bold text-yellow-800 flex items-center gap-2 px-2">
                                <i className="fa-solid fa-lightbulb"></i>
                                <span>Instrucciones para Taller <span className="text-sm font-medium text-yellow-600">(Opcional)</span></span>
                            </legend>
                            <textarea 
                                id="labNotes"
                                name="labNotes"
                                value={labNotes}
                                onChange={(e) => setLabNotes(e.target.value)}
                                rows={3}
                                className="block w-full rounded-md border-yellow-300 shadow-sm sm:text-base transition bg-white hover:bg-yellow-50/50 text-gray-900 px-4 py-3 focus:ring-yellow-500 focus:border-yellow-500"
                                placeholder="Añade aquí cualquier instrucción especial para el laboratorio, como tratamientos específicos, tipo de bisel, montaje especial, etc."
                            ></textarea>
                        </fieldset>
                    </div>
                )}
                {activeView === 'priceCheck' && (
                    <Card title="Consulta de Precios y Stock">
                        <div className="space-y-6">
                            <div className="flex gap-4 items-end">
                                <div className="flex-grow relative">
                                    <Input 
                                        label="Escanear o Ingresar SKU / Nombre" 
                                        placeholder="Ej: FR-001 o Ray-Ban" 
                                        value={priceCheckQuery}
                                        onChange={e => setPriceCheckQuery(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && performPriceCheck(priceCheckQuery)}
                                        icon={<i className="fa-solid fa-search"></i>}
                                        containerClassName="pr-12"
                                    />
                                    <Button 
                                        variant="ghost" 
                                        className="!absolute right-0 bottom-0 !px-3 !py-2"
                                        onClick={() => { setScanContext('check'); setIsScannerOpen(true); }}
                                        aria-label="Escanear código de barras para consulta"
                                    >
                                        <i className="fa-solid fa-barcode text-2xl text-gray-500"></i>
                                    </Button>
                                </div>
                                <Button onClick={() => performPriceCheck(priceCheckQuery)} themeColor={themeColor}>Consultar</Button>
                            </div>

                            {priceCheckResult && (
                                <div className="animate-fade-in space-y-6">
                                    <div className="p-6 bg-white border rounded-xl shadow-md flex flex-col md:flex-row gap-6 items-center">
                                        <div className="flex-shrink-0">
                                            {priceCheckResult.product.imageUrl ? (
                                                <img 
                                                    src={priceCheckResult.product.imageUrl} 
                                                    alt={priceCheckResult.product.name} 
                                                    className="w-32 h-32 object-cover rounded-lg shadow-sm cursor-pointer"
                                                    onClick={() => setViewingImage(priceCheckResult.product.imageUrl!)}
                                                />
                                            ) : (
                                                <div className="w-32 h-32 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                                                    <i className="fa-solid fa-image text-4xl"></i>
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-grow space-y-2 text-center md:text-left">
                                            <h3 className="text-2xl font-bold text-gray-800">{priceCheckResult.product.name}</h3>
                                            <p className="text-gray-500 font-mono text-sm">{priceCheckResult.product.sku}</p>
                                            <div className="flex items-center justify-center md:justify-start gap-4 mt-2">
                                                <div className="text-center px-4 py-2 bg-blue-50 rounded-lg">
                                                    <p className="text-xs text-blue-600 font-bold uppercase">Precio Venta</p>
                                                    <p className="text-2xl font-bold text-blue-800">{displayPrice(priceCheckResult.product.price)}</p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4 min-w-[200px]">
                                            <div className="text-center p-3 bg-green-50 rounded-lg border border-green-100">
                                                <p className="text-xs text-green-700 font-bold uppercase mb-1">Bodega Sucursal</p>
                                                <p className="text-3xl font-bold text-green-800">{priceCheckResult.product.stock}</p>
                                            </div>
                                            <div className="text-center p-3 bg-gray-50 rounded-lg border border-gray-200">
                                                <p className="text-xs text-gray-600 font-bold uppercase mb-1">Bodega Central</p>
                                                <p className="text-3xl font-bold text-gray-800">{priceCheckResult.centralStock}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {relatedFrames.length > 0 && (
                                        <div>
                                            <h4 className="font-bold text-gray-700 mb-3 border-b pb-2">Variantes y Colores Disponibles (Mismo Modelo)</h4>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                                                {relatedFrames.map(frame => (
                                                    <div key={frame.id} className="p-3 border rounded-lg flex items-center gap-3 bg-gray-50 hover:bg-white hover:shadow-sm transition-all">
                                                        <div className="w-12 h-12 bg-white rounded-md flex-shrink-0 overflow-hidden border">
                                                            {frame.imageUrl ? (
                                                                <img src={frame.imageUrl} alt={frame.name} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center text-gray-300"><i className="fa-solid fa-glasses"></i></div>
                                                            )}
                                                        </div>
                                                        <div className="flex-grow min-w-0">
                                                            <p className="font-semibold text-sm truncate" title={frame.name}>{frame.name}</p>
                                                            <p className="text-xs text-gray-500 font-mono">{frame.sku}</p>
                                                            <div className="flex justify-between items-center mt-1">
                                                                <span className="text-xs font-bold text-gray-700">{displayPrice(frame.price)}</span>
                                                                <span className={`text-xs px-1.5 py-0.5 rounded ${frame.stock > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                                    Stock: {frame.stock}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </Card>
                )}
            </div>
        </div>
      </div>

      {/* --- Right Column (Summary & Payment) --- */}
      <div className="lg:col-span-2 flex flex-col gap-4">
        <Card className="!p-0 !overflow-visible relative z-30 flex-shrink-0">
            <div className="p-4 sm:p-5">
                <div className="border-b border-gray-200 flex flex-wrap justify-between items-center gap-2 mb-4 pb-3">
                    <div className="flex items-center gap-3">
                        <i className="fa-solid fa-user-tag text-2xl" style={{ color: themeColor }}></i>
                        <h3 className="text-xl font-semibold text-gray-800">Cliente</h3>
                    </div>
                    {selectedCustomer && (
                        <Button variant="ghost" size="sm" onClick={() => {
                            setSelectedCustomer(null);
                            setCustomerSearchInput('');
                            setTimeout(() => customerInputRef.current?.focus(), 0);
                        }}>
                            <i className="fa-solid fa-arrows-rotate mr-2"></i>
                            Cambiar Cliente
                        </Button>
                    )}
                </div>

                <div ref={customerSearchRef}>
                    {selectedCustomer ? (
                        <div className="animate-fade-in">
                            <p className="font-bold text-2xl" style={{ color: themeColor }}>{selectedCustomer.name}</p>
                            <p className="text-base text-gray-500">{selectedCustomer.rut}</p>
                            {getAge(selectedCustomer.birthDate) && <p className="text-sm text-gray-500">{getAge(selectedCustomer.birthDate)} años</p>}
                        </div>
                    ) : (
                        <div className="relative">
                            <Input
                                ref={customerInputRef}
                                containerClassName="w-full"
                                icon={<i className="fa-solid fa-search"></i>}
                                placeholder="Buscar por Nombre, RUT o Teléfono..."
                                value={customerSearchInput}
                                onChange={(e) => setCustomerSearchInput(e.target.value)}
                                onFocus={() => setIsCustomerDropdownOpen(true)}
                                autoComplete="off"
                            />
                            {isCustomerDropdownOpen && (
                               <div className="absolute z-20 w-full bg-white border border-gray-300 rounded-md mt-1 shadow-lg max-h-60 overflow-y-auto animate-fade-in-down">
                                    <ul className="divide-y divide-gray-100">
                                      {(customerSearchInput ? summarySearchedCustomers : topCustomers).map(c => (
                                          <li key={c.id} onClick={() => {
                                              setSelectedCustomer(c);
                                              setCustomerSearchInput('');
                                              setIsCustomerDropdownOpen(false);
                                          }} className="p-3 hover:bg-blue-50 cursor-pointer transition-colors">
                                              <p className="font-semibold text-gray-800">{c.name}</p>
                                              <p className="text-sm text-gray-500">RUT: {c.rut}</p>
                                          </li>
                                      ))}
                                    </ul>
                                    {(customerSearchInput && summarySearchedCustomers.length === 0) && (
                                        <div className="p-3 text-sm text-center text-gray-500">No se encontraron clientes.</div>
                                    )}
                                    <div
                                        onClick={() => {
                                            handleOpenNewCustomerModal();
                                            setIsCustomerDropdownOpen(false);
                                        }}
                                        className="p-3 hover:bg-blue-50 cursor-pointer text-blue-600 font-semibold border-t border-gray-200 text-center"
                                    >
                                        <i className="fa-solid fa-plus mr-2"></i>
                                        {customerSearchInput && !summarySearchedCustomers.some(c => c.name.toLowerCase() === customerSearchInput.toLowerCase()) 
                                            ? `Crear cliente "${customerSearchInput}"` 
                                            : 'Nuevo Cliente'}
                                    </div>
                               </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </Card>
        
        <div className="flex-grow grid grid-rows-2 gap-4 overflow-hidden">
            <div className="bg-white rounded-xl shadow-md overflow-hidden flex flex-col h-full row-span-1">
                <div className="p-4 sm:p-5 border-b border-gray-200 flex flex-wrap justify-between items-center gap-2">
                    <h3 className="text-xl font-semibold text-gray-800">Carro de Compras</h3>
                </div>
                
                <div className="flex-grow h-0 overflow-y-auto p-3 space-y-3">
                    {cart.length === 0 ? (
                        <p className="text-center text-gray-500 pt-10">El carro está vacío</p>
                    ) : (
                        cart.map((item: CartItem) => {
                            const isInPromo = promotionAnalysis.itemsInPromo.includes(item.id);
                            const itemPrice = item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0);
                            const isLens = item.type === 'Lentes' || item.type === 'Lentes de Contacto';
                            const isMissingPrice = isLens && itemPrice <= 0;

                            return(
                            <div key={item.id} className="flex items-center justify-between">
                                <div className="flex items-center gap-3 flex-grow min-w-0">
                                    {item.imageUrl ? (
                                        <img 
                                            src={item.imageUrl} 
                                            alt={item.name} 
                                            className="h-12 w-12 object-cover rounded-md cursor-pointer hover:scale-105 transition-transform" 
                                            onClick={() => setViewingImage(item.imageUrl!)}
                                        />
                                    ) : (
                                        <div className="h-12 w-12 bg-gray-200 rounded-md flex items-center justify-center text-gray-400 flex-shrink-0">
                                            <i className="fa-solid fa-image"></i>
                                        </div>
                                    )}
                                    <div className="flex-grow min-w-0">
                                        <p className="font-semibold truncate" title={item.name}>
                                            {item.name}
                                            {isInPromo && 
                                                <span className="text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full ml-2" title={promotionAnalysis.appliedPromo?.name}>
                                                    <i className="fa-solid fa-star"></i> Promo
                                                </span>
                                            }
                                        </p>
                                        {isMissingPrice && <p className="text-xs font-bold text-red-600">Sin Precio de Venta</p>}
                                        {item.isBackorder && <p className="text-xs font-semibold text-yellow-600">A pedido ({item.supplier === 'Stock Interno' || !item.supplier ? 'Mercavisión' : item.supplier})</p>}
                                        <p className={`text-sm text-gray-600 ${isInPromo ? 'line-through' : ''}`}>{formatCurrency(typeof item.price === 'number' ? item.price : 0)}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                <Input
                                        label=""
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={item.quantity.toString()}
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/[^0-9]/g, '');
                                            updateQuantity(item.id, val === '' ? 0 : parseInt(val, 10));
                                        }}
                                        className="w-20 text-center !py-1"
                                        containerClassName="w-20"
                                        disabled={item.type === 'Lentes' || item.type === 'Lentes de Contacto'}
                                    />
                                    <Button variant="danger-ghost" size="sm" onClick={() => removeFromCart(item.id)}><i className="fa-solid fa-trash"></i></Button>
                                </div>
                            </div>
                        )})
                    )}
                </div>

                {cart.length > 0 && (
                    <div className="border-t mt-auto p-4 flex-shrink-0">
                        {promotionAnalysis.appliedPromo && (
                             <div className="p-3 bg-green-50 border-t border-b border-green-200 mb-3 text-center rounded-md">
                                <p className="font-bold text-lg text-green-800 flex items-center justify-center gap-2">
                                    <i className="fa-solid fa-star"></i>
                                    {promotionAnalysis.appliedPromo.name} Aplicada
                                </p>
                                <p className="text-sm text-green-700">Armazón + Cristales incluidos en el precio de la promoción.</p>
                            </div>
                        )}
                        <div className="flex justify-between items-center">
                            <div className="text-sm text-gray-400 flex items-center gap-2" title="El estado del guardado se actualiza automáticamente.">
                                {saveStatus === 'saving' && <><div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-gray-500"></div><span>Guardando...</span></>}
                                {saveStatus === 'saved' && <><i className="fa-solid fa-check-circle text-green-500"></i><span>Borrador guardado</span></>}
                                {saveStatus === 'unsaved' && <><i className="fa-solid fa-times-circle text-red-500"></i><span>Error al guardar</span></>}
                            </div>
                            <div className="text-right">
                                <p className="text-gray-500">Subtotal</p>
                                <p className="text-3xl font-bold" style={{ color: themeColor }}>{formatCurrency(total)}</p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            <Card title="Finalizar" className="flex flex-col h-full row-span-1">
                <div className="h-full flex flex-col justify-between">
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                         <div className="space-y-2">
                            <div className="flex items-center p-3 bg-white text-gray-800 border border-gray-200 rounded-lg">
                                <input
                                    id="isQuoteCheckbox"
                                    type="checkbox"
                                    checked={isQuote}
                                    onChange={(e) => { setIsQuote(e.target.checked); if (e.target.checked) setIsAbono(false); }}
                                    className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                    style={{ accentColor: themeColor }}
                                />
                                <label htmlFor="isQuoteCheckbox" className="ml-3 block text-base font-medium text-gray-700 cursor-pointer">
                                    Generar solo cotización
                                </label>
                            </div>
                            <div className="flex items-center p-3 bg-white text-gray-800 border border-gray-200 rounded-lg">
                                <input
                                    id="isAbonoCheckbox"
                                    type="checkbox"
                                    checked={isAbono}
                                    onChange={(e) => { setIsAbono(e.target.checked); if (e.target.checked) setIsQuote(false); }}
                                    className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                    style={{ accentColor: themeColor }}
                                />
                                <label htmlFor="isAbonoCheckbox" className="ml-3 block text-base font-medium text-gray-700 cursor-pointer">
                                    Registrar Abono (Pago Parcial)
                                </label>
                            </div>
                        </div>
                        {!isQuote && (
                            <div className="animate-fade-in space-y-4">
                            <div>
                                <label className="block text-base font-medium text-gray-600 mb-1">Método de Pago</label>
                                <div className="relative">
                                    <i className="fa-solid fa-credit-card text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                                    <select 
                                    value={paymentMethod}
                                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 pl-10 pr-10 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1"
                                    style={numericFieldInputClass.includes('focus:ring-blue-500') ? { '--tw-ring-color': themeColor } as any : {}}
                                    >
                                        <option value="Tarjeta de Débito">Tarjeta de Débito</option>
                                        <option value="Tarjeta de Crédito">Tarjeta de Crédito</option>
                                        <option value="Efectivo">Efectivo</option>
                                        <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                                    </select>
                                </div>
                            </div>
                            
                            {isAbono && (
                                <div className="p-4 bg-gray-50 rounded-lg animate-fade-in space-y-3">
                                    <Input 
                                        label='Monto Abonado'
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={amountPaid} 
                                        onChange={e => setAmountPaid(e.target.value.replace(/[^0-9]/g, ''))} 
                                        placeholder="Ej: 50000"
                                        icon={<i className="fa-solid fa-dollar-sign"></i>} 
                                    />
                                    {balanceDue > 0 && (
                                        <div className="text-center p-2 bg-yellow-100 text-yellow-800 rounded-md">
                                            <p className="font-semibold">Saldo Pendiente: {formatCurrency(balanceDue)}</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {!isAbono && paymentMethod === 'Efectivo' && (
                                <div className="p-4 bg-gray-50 rounded-lg animate-fade-in space-y-3">
                                    <Input 
                                        label='Monto Recibido'
                                        type="text"
                                        inputMode="numeric"
                                        pattern="[0-9]*"
                                        value={amountPaid} 
                                        onChange={e => setAmountPaid(e.target.value.replace(/[^0-9]/g, ''))} 
                                        placeholder="Ej: 80000"
                                        icon={<i className="fa-solid fa-dollar-sign"></i>} 
                                    />
                                    {changeGiven > 0 && (
                                        <div className="text-center p-2 bg-blue-100 text-blue-800 rounded-md">
                                            <p className="font-semibold">Vuelto: {formatCurrency(changeGiven)}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                            </div>
                        )}
                   </div>
                    <div className="mt-4 flex gap-3 items-end">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-600 mb-1">Vendedor <span className="text-red-500">*</span></label>
                            <div className="relative">
                                <i className="fa-solid fa-user-tie text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
                                <select 
                                    value={selectedSellerId}
                                    onChange={(e) => setSelectedSellerId(e.target.value)}
                                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 pl-10 pr-4 py-3 appearance-none focus:outline-none focus:ring-2 focus:ring-offset-1 text-sm"
                                    style={numericFieldInputClass.includes('focus:ring-blue-500') ? { '--tw-ring-color': themeColor } as any : {}}
                                >
                                    <option value="">Seleccionar...</option>
                                    {availableSellers.map(seller => (
                                        <option key={seller.id} value={seller.id}>{seller.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="flex-1">
                            <Button 
                                onClick={handleFinalize} 
                                themeColor={isSubmitError ? '#dc2626' : themeColor} 
                                size="lg" 
                                className={`w-full ${isSubmitError ? 'animate-pulse' : ''}`}
                                disabled={cart.length === 0}
                            >
                                {isQuote ? (
                                    <><i className="fa-solid fa-file-invoice mr-2"></i>Cotizar</>
                                ) : isAbono ? (
                                    <><i className="fa-solid fa-hand-holding-dollar mr-2"></i>Abonar</>
                                ) : (
                                    <><i className="fa-solid fa-check-circle mr-2"></i>Efectuar Venta</>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            </Card>
        </div>
      </div>

       <Modal
            isOpen={validationErrors.length > 0}
            onClose={() => setValidationErrors([])}
            title="Faltan Datos para Finalizar"
            icon={<i className="fa-solid fa-circle-exclamation text-red-600 text-xl"></i>}
            iconBgClass="bg-red-100"
            footer={
                <Button variant="primary" onClick={() => setValidationErrors([])} themeColor={themeColor}>
                    Entendido
                </Button>
            }
        >
            <p className="text-base text-gray-600 mb-4">Por favor, corrija los siguientes puntos antes de continuar:</p>
            <ul className="list-disc list-inside space-y-2 text-gray-700 bg-gray-50 p-3 rounded-md">
                {validationErrors.map((error, index) => (
                    <li key={index}>{error}</li>
                ))}
            </ul>
        </Modal>

        {/* --- SUMMARY / CONFIRMATION MODAL --- */}
        <Modal
            isOpen={isSummaryModalOpen}
            onClose={() => setIsSummaryModalOpen(false)}
            title={summaryData?.isQuote ? 'Resumen de Cotización' : 'Resumen de Venta'}
            icon={<i className="fa-solid fa-clipboard-check text-blue-600 text-xl"></i>}
            footer={
                <div className="flex justify-between w-full">
                    <Button variant="secondary" onClick={() => setIsSummaryModalOpen(false)}>
                        <i className="fa-solid fa-arrow-left mr-2"></i>
                        Cancelar
                    </Button>
                    <Button onClick={handleConfirmSummary} themeColor={themeColor}>
                        <i className="fa-solid fa-check mr-2"></i>
                        Confirmar y Finalizar
                    </Button>
                </div>
            }
        >
            <div className="flex flex-col lg:flex-row gap-4 h-full">
                {/* Left Side (70% on large screens) - Summary Content */}
                <div className="flex-1 lg:w-[70%] space-y-4">
                    <div className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <canvas ref={summaryBarcodeRef} className="max-w-full h-auto" />
                        <p className="text-sm text-gray-500 font-mono mt-2">{summaryData?.tempId}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <p className="font-semibold text-gray-600">Cliente</p>
                            <p className="text-gray-800 font-bold">{summaryData?.customer?.name}</p>
                            <p className="text-gray-500">{summaryData?.customer?.rut}</p>
                        </div>
                        <div className="text-right">
                            <p className="font-semibold text-gray-600">Total a Pagar</p>
                            <p className="text-xl font-bold text-gray-900">{formatCurrency(summaryData?.total || 0)}</p>
                            {summaryData?.isAbono && (
                                <p className="text-green-600 font-semibold">Abono: {formatCurrency(summaryData?.amountPaid)}</p>
                            )}
                        </div>
                    </div>

                    <div className="border-t pt-2 max-h-40 overflow-y-auto">
                        <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Detalle de Items</p>
                        <ul className="space-y-2 text-sm">
                            {summaryData?.cart?.map((item: CartItem) => (
                                <li key={item.id} className="flex justify-between">
                                    <span className="truncate pr-4">{item.name} <span className="text-gray-500">x{item.quantity}</span></span>
                                    {/* Fix: Ensure price is numeric before multiplication */}
                                    <span className="font-mono">{formatCurrency((item.calculatedPrice ?? (typeof item.price === 'number' ? item.price : 0)) * item.quantity)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Right Side (30% on large screens) - Receipt Options */}
                {!summaryData?.isQuote && (
                    <div className="lg:w-[30%] border-t lg:border-t-0 lg:border-l border-gray-200 pt-4 lg:pt-0 lg:pl-4 flex flex-col gap-3">
                        <h4 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Opciones</h4>
                        
                        <label className="flex items-start gap-2 cursor-pointer p-2 rounded hover:bg-gray-50 transition-colors border border-gray-100">
                            <input 
                                type="checkbox" 
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={receiptOptions.print}
                                onChange={(e) => setReceiptOptions(prev => ({ ...prev, print: e.target.checked }))}
                            />
                            <div className="flex flex-col">
                                <span className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                                    <i className="fa-solid fa-print text-gray-500"></i> Imprimir
                                </span>
                                <span className="text-xs text-gray-500">Ticket físico</span>
                            </div>
                        </label>

                        <label className={`flex items-start gap-2 cursor-pointer p-2 rounded hover:bg-gray-50 transition-colors border border-gray-100 ${!summaryData?.customer?.phone ? 'opacity-50 pointer-events-none' : ''}`}>
                            <input 
                                type="checkbox" 
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={receiptOptions.whatsapp}
                                onChange={(e) => setReceiptOptions(prev => ({ ...prev, whatsapp: e.target.checked }))}
                                disabled={!summaryData?.customer?.phone}
                            />
                            <div className="flex flex-col">
                                <span className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                                    <i className="fab fa-whatsapp text-green-500"></i> WhatsApp
                                </span>
                                <span className="text-xs text-gray-500 truncate max-w-[100px]">{summaryData?.customer?.phone || 'Sin móvil'}</span>
                            </div>
                        </label>

                        <label className={`flex items-start gap-2 cursor-pointer p-2 rounded hover:bg-gray-50 transition-colors border border-gray-100 ${!summaryData?.customer?.email ? 'opacity-50 pointer-events-none' : ''}`}>
                            <input 
                                type="checkbox" 
                                className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                checked={receiptOptions.email}
                                onChange={(e) => setReceiptOptions(prev => ({ ...prev, email: e.target.checked }))}
                                disabled={!summaryData?.customer?.email}
                            />
                            <div className="flex flex-col">
                                <span className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                                    <i className="fa-solid fa-envelope text-blue-500"></i> Email
                                </span>
                                <span className="text-xs text-gray-500 truncate max-w-[100px]">{summaryData?.customer?.email || 'Sin correo'}</span>
                            </div>
                        </label>
                    </div>
                )}
            </div>
        </Modal>

      <NewCustomerModal
        isOpen={isNewCustomerModalOpen}
        onClose={() => setIsNewCustomerModalOpen(false)}
        onCustomerCreated={handleCustomerCreated}
        customers={customers}
        themeColor={themeColor}
        branchId={branchId}
        tenantId={tenantId!}
        initialName={customerSearchInput}
      />

      <Modal
        isOpen={isNewOphthalmologistModalOpen}
        onClose={() => setIsNewOphthalmologistModalOpen(false)}
        title="Añadir Nuevo Especialista"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsNewOphthalmologistModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateOphthalmologist} themeColor={themeColor}>Guardar Especialista</Button>
          </div>
        }
      >
        <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input name="name" label="Nombre" value={newOphthalmologistForm.name} onChange={handleNewOphthalmologistFormChange} placeholder="Ej: Dr. Juan Pérez"/>
                <Input name="rut" label="RUT" value={newOphthalmologistForm.rut} onChange={handleNewOphthalmologistFormChange} placeholder="Ej: 12.345.678-9"/>
                <div>
                    <label className="block text-base font-medium text-gray-600 mb-1">Especialidad</label>
                    <select 
                        name="specialty" 
                        value={newOphthalmologistForm.specialty} 
                        onChange={handleNewOphthalmologistFormChange}
                        className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition !bg-white hover:bg-gray-50 text-gray-900 px-4 py-3"
                    >
                        {specialtyOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                        <option value="add_new" style={{ color: themeColor, fontWeight: 'bold' }}>+ Añadir otra</option>
                    </select>
                </div>
                <Input name="phone" label="Teléfono" value={newOphthalmologistForm.phone} onChange={handleNewOphthalmologistFormChange} placeholder="+56912345678" />
                <Input name="insurance" label="Previsión" value={newOphthalmologistForm.insurance} onChange={handleNewOphthalmologistFormChange} placeholder="Fonasa, Consalud, etc." />
                <Input name="medicalCenter" label="Centro Médico" value={newOphthalmologistForm.medicalCenter} onChange={handleNewOphthalmologistFormChange} placeholder="Clínica Central" />
            </div>
            <div>
                <label className="block text-base font-medium text-gray-600 mb-1">Observaciones</label>
                <textarea 
                    name="observations" 
                    value={newOphthalmologistForm.observations} 
                    onChange={handleNewOphthalmologistFormChange}
                    rows={3}
                    className="block w-full rounded-md border-gray-300 shadow-sm sm:text-base transition bg-gray-50 hover:bg-gray-100 text-gray-900 px-4 py-3"
                    placeholder="Especialista en retina, etc."
                />
            </div>
          </div>
      </Modal>

       <Modal
            isOpen={!!labOrderModalData}
            onClose={() => setLabOrderModalData(null)}
            title="Generar Email para Orden de Taller"
            icon={<i className="fa-solid fa-envelope-open-text text-blue-600"></i>}
        >
            {labOrderModalData && (
                <div className="space-y-4">
                    <p className="text-sm text-gray-600">Copie los siguientes campos y péguelos en su cliente de correo electrónico para enviar la orden de taller.</p>
                    <div className="space-y-3">
                        <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">PARA:</label>
                            <div className="flex items-center gap-2 p-2 bg-gray-100 rounded-md">
                                <span className="font-mono text-sm text-gray-800 flex-grow">{labOrderModalData.to}</span>
                                <Button size="sm" variant="ghost" onClick={() => handleCopy(labOrderModalData.to, 'to')}>
                                    {copiedState === 'to' ? <><i className="fa-solid fa-check text-green-500 mr-1"></i>Copiado</> : <><i className="fa-solid fa-copy mr-1"></i>Copiar</>}
                                </Button>
                            </div>
                        </div>
                         <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">ASUNTO:</label>
                             <div className="flex items-center gap-2 p-2 bg-gray-100 rounded-md">
                                <span className="text-sm text-gray-800 flex-grow">{labOrderModalData.subject}</span>
                                <Button size="sm" variant="ghost" onClick={() => handleCopy(labOrderModalData.subject, 'subject')}>
                                     {copiedState === 'subject' ? <><i className="fa-solid fa-check text-green-500 mr-1"></i>Copiado</> : <><i className="fa-solid fa-copy mr-1"></i>Copiar</>}
                                </Button>
                            </div>
                        </div>
                         <div>
                            <label className="text-xs font-bold text-gray-500 uppercase">CUERPO DEL MENSAJE:</label>
                             <div className="relative">
                                <textarea readOnly value={labOrderModalData.body} rows={10} className="w-full p-2 bg-gray-100 rounded-md font-mono text-xs text-gray-800 resize-none"></textarea>
                                <Button size="sm" variant="ghost" onClick={() => handleCopy(labOrderModalData.body, 'body')} className="absolute top-2 right-2">
                                     {copiedState === 'body' ? <><i className="fa-solid fa-check text-green-500 mr-1"></i>Copiado</> : <><i className="fa-solid fa-copy mr-1"></i>Copiar</>}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
       </Modal>

       {viewingImage && <ImageViewerModal imageUrl={viewingImage} onClose={() => setViewingImage(null)} />}
       <Modal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} title="Escanear Código de Producto">
           <QrScanner onScanSuccess={handleScanSuccess} onClose={() => setIsScannerOpen(false)} scanError={scanError} />
       </Modal>
       <Modal isOpen={isAiModalOpen} onClose={() => setIsAiModalOpen(false)} title="Análisis de IA de Gemini">
            {aiAnalysis ? (
                <div className="space-y-4 animate-fade-in">
                    <div>
                        <h4 className="font-semibold text-lg text-gray-800">Explicación para {formData.patientName}</h4>
                        <p className="text-gray-600 bg-gray-50 p-3 rounded-md">{aiAnalysis.patientFriendlyExplanation}</p>
                    </div>
                     <div>
                        <h4 className="font-semibold text-lg text-gray-800">Recomendaciones de Lentes</h4>
                        <ul className="list-disc list-inside text-gray-600 bg-gray-50 p-3 rounded-md">
                            {aiAnalysis.lensRecommendations.map((rec, i) => <li key={i}>{rec}</li>)}
                        </ul>
                     </div>
                     <div>
                        <h4 className="font-semibold text-lg text-gray-800">Sugerencias de Armazones</h4>
                         <ul className="list-disc list-inside text-gray-600 bg-gray-50 p-3 rounded-md">
                            {aiAnalysis.frameSuggestions.map((sug, i) => <li key={i}>{sug}</li>)}
                         </ul>
                     </div>
                </div>
            ) : (
                <p>Cargando análisis...</p>
            )}
        </Modal>
    </div>
  );
};

export default OpticalPOS;
