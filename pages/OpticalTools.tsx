
import React, { useState, useMemo, useEffect } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import InfoTooltip from '../components/ui/InfoTooltip';
import Button from '../components/ui/Button';
import { transpose, calculateMeridianPowers, prenticePrism, sphericalEquivalent, vertexConversion, calculateDecentration, calculateCrossCylinder, DEFAULTS, snellenToDecimal, snellenToLogMAR, decimalToSnellen, logMARToSnellen, estimatedEdgeThickness, recommendBaseCurve } from '../utils/opticalCalculations';

const ResultDisplay: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="p-4 bg-teal-50 rounded-lg border-l-4 border-teal-500 animate-fade-in">
        <h4 className="font-semibold text-teal-800 mb-2">{title}</h4>
        {children}
    </div>
);

const TranspositionCalculator: React.FC = () => {
    const [sph, setSph] = useState('');
    const [cyl, setCyl] = useState('');
    const [axis, setAxis] = useState('');

    const result = useMemo(() => {
        const sphNum = parseFloat(sph);
        const cylNum = parseFloat(cyl);
        const axisNum = parseInt(axis, 10);

        if (isNaN(sphNum) || isNaN(cylNum) || isNaN(axisNum) || cylNum === 0 || axisNum < DEFAULTS.AXIS_MIN || axisNum > DEFAULTS.AXIS_MAX) {
            return null;
        }
        
        return transpose({ sphere: sphNum, cylinder: cylNum, axis: axisNum });
    }, [sph, cyl, axis]);

    return (
        <Card title="Calculadora de Transposición">
            <p className="text-sm text-gray-600 mb-4">
                Convierte una receta de formato de cilindro positivo a negativo (o viceversa). Esto asegura que la receta se escriba en el formato requerido por el laboratorio, sin cambiar su poder correctivo.
            </p>
            <div className="space-y-4">
                <div>
                    <h4 className="font-semibold text-gray-700 mb-2">Datos de Entrada</h4>
                    <div className="grid grid-cols-3 gap-2">
                        <Input label="ESF" type="number" step="0.25" min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} value={sph} onChange={e => setSph(e.target.value)} placeholder="0.00" tooltip="Esfera: Corrige miopía (-) o hipermetropía (+)." />
                        <Input label="CIL" type="number" step="0.25" min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} value={cyl} onChange={e => setCyl(e.target.value)} placeholder="0.00" tooltip="Cilindro: Corrige el astigmatismo." />
                        <Input label="EJE" type="number" min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} step="1" value={axis} onChange={e => setAxis(e.target.value)} placeholder={`${DEFAULTS.AXIS_MIN}-${DEFAULTS.AXIS_MAX}`} tooltip="Eje: Orientación del astigmatismo." />
                    </div>
                </div>
                {result && (
                    <ResultDisplay title="Receta Transpuesta">
                        <div className="flex justify-around text-center">
                            <div>
                                <p className="text-sm text-gray-500">ESF</p>
                                <p className="text-xl font-bold text-teal-900">{result.sphere.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">CIL</p>
                                <p className="text-xl font-bold text-teal-900">{result.cylinder.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500">EJE</p>
                                <p className="text-xl font-bold text-teal-900">{result.axis}°</p>
                            </div>
                        </div>
                    </ResultDisplay>
                )}
            </div>
        </Card>
    );
};

const NearPowerCalculator: React.FC = () => {
    const [od, setOd] = useState({ sph: '', cyl: '', axis: '' });
    const [oi, setOi] = useState({ sph: '', cyl: '', axis: '' });
    const [add, setAdd] = useState('');

    const handleOdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setOd(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };
    const handleOiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setOi(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const result = useMemo(() => {
        const addNum = parseFloat(add);
        if (isNaN(addNum) || addNum <= 0) return null;

        const pFloat = (val: string) => val === '' ? NaN : parseFloat(val);

        const odSph = pFloat(od.sph);
        const oiSph = pFloat(oi.sph);
        
        const hasOd = !isNaN(odSph);
        const hasOi = !isNaN(oiSph);

        if (!hasOd && !hasOi) return null;

        const nearOdSph = hasOd ? (odSph + addNum).toFixed(2) : '--';
        const nearOiSph = hasOi ? (oiSph + addNum).toFixed(2) : '--';
        
        const odCylStr = hasOd && od.cyl !== '' ? parseFloat(od.cyl).toFixed(2) : '0.00';
        const oiCylStr = hasOi && oi.cyl !== '' ? parseFloat(oi.cyl).toFixed(2) : '0.00';
        
        const odAxisStr = hasOd && od.axis !== '' ? od.axis : '0';
        const oiAxisStr = hasOi && oi.axis !== '' ? oi.axis : '0';

        return {
            od: { sph: nearOdSph, cyl: odCylStr, axis: odAxisStr },
            oi: { sph: nearOiSph, cyl: oiCylStr, axis: oiAxisStr }
        };

    }, [od, oi, add]);

    return (
        <Card title="Calculadora de Potencia de Cerca">
            <p className="text-sm text-gray-600 mb-4">
                Calcula la receta para visión de cerca sumando el valor de la Adición (ADD) a la esfera de lejos. El cilindro y el eje no se modifican.
            </p>
            <div className="space-y-4">
                <div className="p-4 border rounded-lg bg-gray-50">
                    <h4 className="font-semibold text-gray-700 mb-2">Receta de Lejos</h4>
                    {/* OD */}
                    <div className="grid grid-cols-4 items-center gap-2 mb-2">
                        <span className="font-bold w-10 col-span-1">OD:</span>
                        <Input containerClassName="col-span-1" name="sph" type="number" step="0.25" value={od.sph} onChange={handleOdChange} placeholder="ESF"/>
                        <Input containerClassName="col-span-1" name="cyl" type="number" step="0.25" value={od.cyl} onChange={handleOdChange} placeholder="CIL"/>
                        <Input containerClassName="col-span-1" name="axis" type="number" min="0" max="180" value={od.axis} onChange={handleOdChange} placeholder="EJE"/>
                    </div>
                     {/* OI */}
                     <div className="grid grid-cols-4 items-center gap-2">
                        <span className="font-bold w-10 col-span-1">OI:</span>
                        <Input containerClassName="col-span-1" name="sph" type="number" step="0.25" value={oi.sph} onChange={handleOiChange} placeholder="ESF"/>
                        <Input containerClassName="col-span-1" name="cyl" type="number" step="0.25" value={oi.cyl} onChange={handleOiChange} placeholder="CIL"/>
                        <Input containerClassName="col-span-1" name="axis" type="number" min="0" max="180" value={oi.axis} onChange={handleOiChange} placeholder="EJE"/>
                    </div>
                </div>

                 <div>
                     <Input label="Adición (ADD)" type="number" step="0.25" min="0" max="4.00" value={add} onChange={e => setAdd(e.target.value)} placeholder="+1.75" tooltip="Potencia extra para visión de cerca." />
                </div>
                
                {result && (
                    <ResultDisplay title="Receta de Cerca Resultante">
                        <div className="space-y-2 font-mono">
                           {result.od.sph !== '--' && <p className="font-semibold text-gray-800">OD: <span className="text-lg text-teal-900">{`${result.od.sph} / ${result.od.cyl} / ${result.od.axis}°`}</span></p>}
                           {result.oi.sph !== '--' && <p className="font-semibold text-gray-800">OI: <span className="text-lg text-teal-900">{`${result.oi.sph} / ${result.oi.cyl} / ${result.oi.axis}°`}</span></p>}
                        </div>
                    </ResultDisplay>
                )}
            </div>
        </Card>
    );
};


const DuochromeTestSimulator: React.FC = () => {
    const [targetSph, setTargetSph] = useState('0.00');
    const [currentSph, setCurrentSph] = useState(0.00);

    useEffect(() => {
        const newTarget = parseFloat(targetSph);
        if (!isNaN(newTarget)) {
            setCurrentSph(newTarget);
        }
    }, [targetSph]);

    const handleAdjust = (amount: number) => {
        setCurrentSph(prev => parseFloat((prev + amount).toFixed(2)));
    };

    const handleReset = () => {
        const newTarget = parseFloat(targetSph);
        if (!isNaN(newTarget)) {
            setCurrentSph(newTarget);
        }
    };

    const { redBlur, greenBlur } = useMemo(() => {
        const baseSph = parseFloat(targetSph);
        if (isNaN(baseSph)) return { redBlur: 0, greenBlur: 0 };

        const difference = currentSph - baseSph;
        const blurFactor = 10; // 10px blur per diopter of error

        const greenBlur = Math.max(0, difference * blurFactor);
        const redBlur = Math.max(0, -difference * blurFactor);

        return { redBlur, greenBlur };
    }, [targetSph, currentSph]);

    return (
        <Card title="Simulador de Test Duocromático">
            <p className="text-sm text-gray-600 mb-4">
                Refina la refracción esférica utilizando la aberración cromática. El objetivo es que las letras en ambos fondos se vean igualmente nítidas.
            </p>
            <div className="space-y-4">
                <Input 
                    label="Esfera Objetivo (Rx final del paciente)" 
                    type="number" 
                    step="0.25" 
                    value={targetSph} 
                    onChange={e => setTargetSph(e.target.value)} 
                    placeholder="Ej: -1.25"
                />
                <div className="grid grid-cols-2 gap-2 h-32">
                    <div className="bg-red-600 rounded-lg flex items-center justify-center p-2">
                        <span className="text-black font-bold text-5xl tracking-widest" style={{ filter: `blur(${redBlur}px)`, transition: 'filter 0.3s ease' }}>
                            FP
                        </span>
                    </div>
                    <div className="bg-green-500 rounded-lg flex items-center justify-center p-2">
                        <span className="text-black font-bold text-5xl tracking-widest" style={{ filter: `blur(${greenBlur}px)`, transition: 'filter 0.3s ease' }}>
                            TOZ
                        </span>
                    </div>
                </div>
                <div className="p-3 bg-gray-100 rounded-lg text-center">
                    <p className="text-sm text-gray-600 mb-1">Ajuste la refracción hasta que ambos lados se vean igual de nítidos.</p>
                    <p className="text-xs text-gray-500">"Más positivo para verde, más negativo para rojo".</p>
                </div>
                <div className="p-4 bg-white rounded-lg border shadow-inner">
                    <div className="flex items-center justify-between">
                        <span className="text-lg font-medium text-gray-700">Esfera Actual:</span>
                        <span className="text-2xl font-bold text-teal-700 font-mono">{currentSph.toFixed(2)} D</span>
                    </div>
                    <div className="flex gap-2 mt-3">
                        <Button onClick={() => handleAdjust(-0.25)} className="w-full">-0.25 (Rojo más nítido)</Button>
                        <Button onClick={() => handleAdjust(0.25)} className="w-full">+0.25 (Verde más nítido)</Button>
                    </div>
                     <Button onClick={handleReset} variant="ghost" className="w-full mt-2">Resetear</Button>
                </div>
            </div>
        </Card>
    );
};


const MeridianPowerCalculator: React.FC = () => {
    const [sph, setSph] = useState('');
    const [cyl, setCyl] = useState('');
    const [axis, setAxis] = useState('');
    
    const result = useMemo(() => {
        const sphNum = parseFloat(sph);
        const cylNum = parseFloat(cyl);
        const axisNum = parseInt(axis, 10);

        if (isNaN(sphNum) || isNaN(cylNum) || isNaN(axisNum)) {
            return null;
        }

       return calculateMeridianPowers(sphNum, cylNum, axisNum);

    }, [sph, cyl, axis]);

    return (
        <Card title="Potencia en Meridianos Principales">
            <p className="text-sm text-gray-600 mb-4">
                Calcula la potencia efectiva de la lente en sus dos meridianos principales (los ejes más débiles y más fuertes). Esto es útil para comprender el efecto de la corrección del astigmatismo.
            </p>
             <div className="space-y-4">
                <div>
                    <h4 className="font-semibold text-gray-700 mb-2">Datos de Entrada</h4>
                    <div className="grid grid-cols-3 gap-2">
                        <Input label="ESF" type="number" step="0.25" min={DEFAULTS.SPH_MIN} max={DEFAULTS.SPH_MAX} value={sph} onChange={e => setSph(e.target.value)} placeholder="0.00" />
                        <Input label="CIL" type="number" step="0.25" min={DEFAULTS.CYL_MIN_NEG} max={DEFAULTS.CYL_MAX_POS} value={cyl} onChange={e => setCyl(e.target.value)} placeholder="0.00" />
                        <Input label="EJE" type="number" min={DEFAULTS.AXIS_MIN} max={DEFAULTS.AXIS_MAX} step="1" value={axis} onChange={e => setAxis(e.target.value)} placeholder="1-180" />
                    </div>
                </div>
                {result && (
                     <ResultDisplay title="Potencia en Meridianos">
                        <div className="space-y-2">
                             <div className="flex justify-between items-center">
                                <span className="text-gray-600">Potencia en {result.axisMeridian}°:</span>
                                <span className="font-bold text-lg text-teal-900">{result.powerAtAxis} D</span>
                            </div>
                             <div className="flex justify-between items-center">
                                <span className="text-gray-600">Potencia en {result.perpendicularMeridian}°:</span>
                                <span className="font-bold text-lg text-teal-900">{result.powerAt90deg} D</span>
                            </div>
                        </div>
                    </ResultDisplay>
                )}
            </div>
        </Card>
    );
};

const OpticalTools: React.FC = () => {
    return (
        <div className="space-y-6">
            <TranspositionCalculator />
            <NearPowerCalculator />
            <DuochromeTestSimulator />
            <MeridianPowerCalculator />
        </div>
    );
};

export default OpticalTools;
