import { jsPDF } from "jspdf";
import autoTable from 'jspdf-autotable';
import { ReportPayload, Sale, User, Prescription, PriceMatrix, CombinedPriceTier, PriceTier } from '../types';
import { formatCurrency, parseDateString } from './formatter';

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

const displayPrice = (price: number | PriceMatrix) => {
    if (typeof price === 'number') return formatCurrency(price);
    
    let minPrice = Infinity;
    const matrix = price as PriceMatrix;
    const allTiers: PriceTier[] = [
        ...(matrix.sphPositive || []), 
        ...(matrix.sphNegative || []), 
        ...(matrix.cylPurePositive || []),
        ...(matrix.cylPureNegative || [])
    ];
    
    for (const tier of allTiers) {