import React, { useState, useMemo } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { Quote, Prescription, Branch } from '../types';
import { generateQuotePdf } from '../utils/quoteGenerator';
import { ConfirmModal } from '../components/ui/Modal';
import { formatCurrency } from '../utils/formatter';

interface QuotesProps {
    quotes: Quote[];
    prescriptions: Prescription[];
    onNavigate: (page: string, data?: any) => void;
    onDelete: (quoteId: string) => void;
    themeColor: string;
    logoUrl: string | null;
    currentBranch: Branch | undefined;
}

const statusStyles: { [key in Quote['status']]: string } = {
    Enviado: 'bg-blue-100 text-blue-800',
    Aceptado: 'bg-green-100 text-green-800',
    Expirado: 'bg-gray-100 text-gray-800',
    Borrador: 'bg-yellow-100 text-yellow-800',
};

const Quotes: React.FC<QuotesProps> = ({ quotes, prescriptions, onNavigate, onDelete, themeColor, logoUrl, currentBranch }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
    const [quoteToDelete, setQuoteToDelete] = useState<string | null>(null);

    const handleDelete = (id: string) => {
        setQuoteToDelete(id);
        setIsConfirmModalOpen(true);
    };

    const confirmDelete = () => {
        if (quoteToDelete) {
            onDelete(quoteToDelete);
            setIsConfirmModalOpen(false);
            setQuoteToDelete(null);
        }
    };

    const handleConvertToSale = (quote: Quote) => {
        onNavigate('Punto de Venta', quote);
    };

    const handleDownloadPdf = async (quote: Quote) => {
        const prescription = prescriptions.find(p => p.id === quote.prescriptionId);
        if (!prescription) {
            alert("Error: No se encontró la receta asociada a esta cotización.");
            return;
        }
        try {
            await generateQuotePdf({
                quoteId: quote.id,
                customer: { name: quote.customerName, rut: 'N/A' }, // Customer object is not fully available here, but name/rut is enough for PDF
                cart: quote.items,
                total: quote.total,
                prescription,
                logoUrl,
                branch: currentBranch
            });
        } catch (error) {
            console.error("Error generating PDF:", error);
            alert("Hubo un error al generar el PDF. Por favor, intente de nuevo.");
        }
    };

    const filteredQuotes = useMemo(() => {
        const sorted = [...quotes].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        if (!searchTerm) return sorted;
        return sorted.filter(q =>
            q.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            q.id.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [quotes, searchTerm]);

    return (
        <>
            <Card title="Gestión de Cotizaciones">
                <div className="mb-4">
                    <Input label="Buscar por Cliente o N° de Cotización" placeholder="Ingrese nombre o ID..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-base text-left text-gray-600">
                        <thead className="text-base text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">N° Cotización</th>
                                <th scope="col" className="px-6 py-3">Cliente</th>
                                <th scope="col" className="px-6 py-3">Fecha</th>
                                <th scope="col" className="px-6 py-3">Vence</th>
                                <th scope="col" className="px-6 py-3 text-right">Total</th>
                                <th scope="col" className="px-6 py-3 text-center">Estado</th>
                                <th scope="col" className="px-6 py-3">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredQuotes.map((quote) => (
                                <tr key={quote.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 font-mono">{quote.id}</td>
                                    <td className="px-6 py-4 font-medium text-gray-900">{quote.customerName}</td>
                                    <td className="px-6 py-4">{quote.date}</td>
                                    <td className="px-6 py-4">{quote.expiryDate}</td>
                                    <td className="px-6 py-4 font-semibold text-right">{formatCurrency(quote.total)}</td>
                                    <td className="px-6 py-4 text-center">
                                        <span className={`px-2 py-1 rounded-full text-sm font-semibold ${statusStyles[quote.status]}`}>
                                            {quote.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex space-x-2">
                                            {quote.status !== 'Aceptado' && (
                                                <Button variant="ghost" size="sm" onClick={() => handleConvertToSale(quote)} themeColor={themeColor} title="Convertir a Venta">
                                                    <i className="fa-solid fa-dollar-sign"></i>
                                                </Button>
                                            )}
                                            <Button variant="ghost" size="sm" onClick={() => handleDownloadPdf(quote)} themeColor={themeColor} title="Descargar PDF"><i className="fa-solid fa-file-pdf"></i></Button>
                                            <Button variant="danger-ghost" size="sm" onClick={() => handleDelete(quote.id)} title="Eliminar"><i className="fa-solid fa-trash"></i></Button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {filteredQuotes.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="text-center py-10 text-gray-500">No se encontraron cotizaciones.</td>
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
                title="Eliminar Cotización"
                message="¿Está seguro de que desea eliminar esta cotización? Esta acción es permanente y no podrá recuperarse."
            />
        </>
    );
};

export default Quotes;