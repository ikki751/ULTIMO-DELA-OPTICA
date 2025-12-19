
import { GoogleGenAI, Type } from "@google/genai";
import { Prescription, AIAnalysis } from '../types';

// IMPORTANT: This key is managed externally and should not be hardcoded.
// It is assumed to be available in the execution environment.
const API_KEY = process.env.API_KEY;

if (!API_KEY) {
    console.warn("API_KEY environment variable not set. Gemini API calls will fail.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY! });

// --- Circuit Breaker State ---
const circuitBreaker = {
  state: 'CLOSED' as 'CLOSED' | 'OPEN' | 'HALF_OPEN',
  failures: 0,
  lastFailureTime: 0,
  cooldownPeriod: 30000, // 30 seconds
  failureThreshold: 3,
};

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    patientFriendlyExplanation: {
      type: Type.STRING,
      description: "Una explicación sencilla y fácil de entender de las necesidades de corrección visual del paciente basada en la receta. Explica qué significan miopía, hipermetropía, astigmatismo y presbicia en términos simples si aplican. Mantenlo conciso y tranquilizador."
    },
    lensRecommendations: {
      type: Type.ARRAY,
      description: "Una lista de tipos de lentes y tratamientos adecuados. Por ejemplo: 'Se recomiendan lentes de alto índice 1.67 para gafas más finas y ligeras', 'Lentes progresivas para una visión nítida a todas las distancias', 'Tratamiento antirreflejo para reducir el deslumbramiento'.",
      items: { type: Type.STRING }
    },
    frameSuggestions: {
      type: Type.ARRAY,
      description: "Una lista de sugerencias de tipos de armazones que serían adecuados para la receta. Por ejemplo: 'Armazones de montura completa para soportar mejor lentes más gruesas', 'Armazones más pequeños y redondeados pueden minimizar la distorsión de la lente'.",
      items: { type: Type.STRING }
    }
  },
  required: ["patientFriendlyExplanation", "lensRecommendations", "frameSuggestions"]
};

export const analyzePrescriptionWithGemini = async (prescription: Prescription): Promise<AIAnalysis> => {
    // 1. Check Circuit Breaker State
    if (circuitBreaker.state === 'OPEN') {
        const timeSinceFailure = Date.now() - circuitBreaker.lastFailureTime;
        if (timeSinceFailure > circuitBreaker.cooldownPeriod) {
            circuitBreaker.state = 'HALF_OPEN'; // Attempt one more call
        } else {
            console.error("Circuit is OPEN. Call blocked.");
            throw new Error(`El servicio de IA no está disponible temporalmente. Por favor, espere ${Math.round((circuitBreaker.cooldownPeriod - timeSinceFailure) / 1000)}s.`);
        }
    }

    const prompt = `
        Analiza la siguiente receta óptica para un paciente.
        Proporciona una explicación amigable para el paciente, recomienda tipos de lentes adecuados y sugiere estilos de armazones apropiados.
        
        Detalles de la receta:
        - Ojo Derecho (OD): ESF ${prescription.rightEye.sph}, CIL ${prescription.rightEye.cyl}, EJE ${prescription.rightEye.axis}
        - Ojo Izquierdo (OI): ESF ${prescription.leftEye.sph}, CIL ${prescription.leftEye.cyl}, EJE ${prescription.leftEye.axis}
        - ADD: ${prescription.add}
        - Oftalmólogo: ${prescription.ophthalmologistName}
        - DP Lejos: ${prescription.pdLejos}
        - DP Cerca: ${prescription.pdCerca}
        - Altura OD: ${prescription.alturaOD}
        - Altura OI: ${prescription.alturaOI}
        - Prisma OD: ${prescription.prismaOD || 'N/A'} Δ Base ${prescription.prismaBaseOD || 'N/A'}
        - Prisma OI: ${prescription.prismaOI || 'N/A'} Δ Base ${prescription.prismaBaseOI || 'N/A'}

        Basándote en estos valores, identifica los problemas de visión (ej. miopía, hipermetropía, astigmatismo, presbicia) y genera el análisis.
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.5,
            },
        });
        
        // 2. On Success, reset the circuit
        circuitBreaker.state = 'CLOSED';
        circuitBreaker.failures = 0;

        const jsonText = response.text.trim();
        const analysisData = JSON.parse(jsonText);

        return analysisData as AIAnalysis;

    } catch (error) {
        // 3. On Failure, record it and potentially trip the circuit
        circuitBreaker.failures++;
        circuitBreaker.lastFailureTime = Date.now();
        
        if (circuitBreaker.state === 'HALF_OPEN' || circuitBreaker.failures >= circuitBreaker.failureThreshold) {
            circuitBreaker.state = 'OPEN';
            console.warn(`Circuit Breaker tripped to OPEN state after ${circuitBreaker.failures} failures.`);
        }

        // Special handling for rate limit errors to trip the circuit immediately
        if (error instanceof Error && /rate limit|429/i.test(error.message)) {
            circuitBreaker.state = 'OPEN';
            console.warn("Rate limit detected. Circuit forced OPEN.");
        }
        
        console.error("Error calling Gemini API:", error);
        throw new Error("Failed to get analysis from Gemini API.");
    }
};

// NEW: Define the schema for prescription extraction
const prescriptionExtractionSchema = {
    type: Type.OBJECT,
    properties: {
        rightEye: {
            type: Type.OBJECT,
            properties: {
                sph: { type: Type.NUMBER, description: "La esfera (SPH) del ojo derecho. Devuelve null si no se encuentra." },
                cyl: { type: Type.NUMBER, description: "El cilindro (CYL) del ojo derecho. Devuelve 0 si no se encuentra o no aplica." },
                axis: { type: Type.NUMBER, description: "El eje (AXIS) del ojo derecho. Devuelve 0 si no se encuentra o no aplica." },
            },
        },
        leftEye: {
            type: Type.OBJECT,
            properties: {
                sph: { type: Type.NUMBER, description: "La esfera (SPH) del ojo izquierdo. Devuelve null si no se encuentra." },
                cyl: { type: Type.NUMBER, description: "El cilindro (CYL) del ojo izquierdo. Devuelve 0 si no se encuentra o no aplica." },
                axis: { type: Type.NUMBER, description: "El eje (AXIS) del ojo izquierdo. Devuelve 0 si no se encuentra o no aplica." },
            },
        },
        add: {
            type: Type.NUMBER,
            description: "La adición (ADD). Devuelve 0 si no se encuentra o no aplica."
        }
    }
};

// NEW: Define the expected structure of the parsed JSON
interface ExtractedRxData {
    rightEye: { sph: number | null; cyl: number | null; axis: number | null; };
    leftEye: { sph: number | null; cyl: number | null; axis: number | null; };
    add: number | null;
}


// NEW: Function to extract data from an image
export const extractPrescriptionFromImage = async (base64Image: string): Promise<ExtractedRxData> => {
     // Check Circuit Breaker State (reusing existing logic)
    if (circuitBreaker.state === 'OPEN') {
        const timeSinceFailure = Date.now() - circuitBreaker.lastFailureTime;
        if (timeSinceFailure > circuitBreaker.cooldownPeriod) {
            circuitBreaker.state = 'HALF_OPEN';
        } else {
            console.error("Circuit is OPEN. Call blocked.");
            throw new Error(`El servicio de IA no está disponible temporalmente. Por favor, espere ${Math.round((circuitBreaker.cooldownPeriod - timeSinceFailure) / 1000)}s.`);
        }
    }

    const prompt = `
        Analiza la imagen de esta receta óptica. Extrae los valores de esfera (ESF/SPH), cilindro (CIL/CYL), eje (EJE/AXIS) para cada ojo (OD/Derecho y OI/Izquierdo) y la adición (ADD).
        - Si un valor no está presente o no es legible, devuelve null para ese campo específico.
        - Si el cilindro o el eje no aplican (ej. es una receta solo esférica), devuelve 0.
        - Asegúrate de que la esfera y el cilindro sean números, conservando su signo positivo o negativo.
        - El eje debe ser un número entero.
        - La adición debe ser un número positivo.
        Devuelve el resultado en el formato JSON especificado.
    `;

    try {
        const imagePart = {
            inlineData: {
                mimeType: 'image/jpeg', // Assuming jpeg, could be png etc.
                data: base64Image,
            },
        };

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: { parts: [{ text: prompt }, imagePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: prescriptionExtractionSchema,
            },
        });

        // On Success, reset the circuit
        circuitBreaker.state = 'CLOSED';
        circuitBreaker.failures = 0;

        const jsonText = response.text.trim();
        const extractedData = JSON.parse(jsonText);

        return extractedData as ExtractedRxData;

    } catch (error) {
        // On Failure, record it
        circuitBreaker.failures++;
        circuitBreaker.lastFailureTime = Date.now();
        if (circuitBreaker.state === 'HALF_OPEN' || circuitBreaker.failures >= circuitBreaker.failureThreshold) {
            circuitBreaker.state = 'OPEN';
        }
        console.error("Error calling Gemini API for image extraction:", error);
        throw new Error("No se pudo extraer la información de la imagen. Intente con una imagen más clara.");
    }
};
