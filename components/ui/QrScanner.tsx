import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import Button from './Button';

interface QrScannerProps {
  onScanSuccess: (decodedText: string) => void;
  onClose: () => void;
  scanError: string | null;
}

const QrScanner: React.FC<QrScannerProps> = ({ onScanSuccess, onClose, scanError }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerId = "qr-reader";
  const [initError, setInitError] = useState<string | null>(null);

  // Use refs to hold the latest callbacks to avoid re-running the effect on prop changes.
  const onScanSuccessRef = useRef(onScanSuccess);
  onScanSuccessRef.current = onScanSuccess;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    // This effect should run only once on mount and clean up on unmount.
    
    // Prevent re-initialization in React strict mode or if already running.
    if (document.getElementById(readerId)?.childElementCount > 0 || scannerRef.current) {
      return;
    }
    
    const qrScanner = new Html5Qrcode(readerId, { verbose: false }); // Verbose false to reduce console noise
    scannerRef.current = qrScanner;

    const config = {
      fps: 10,
      qrbox: { width: 250, height: 250 },
      rememberLastUsedCamera: true,
      supportedScanTypes: []
    };

    const scanSuccessWrapper = (decodedText: string) => {
      // Wrapper to ensure scanner is stopped before calling the success callback
      if (scannerRef.current?.getState() === Html5QrcodeScannerState.SCANNING) {
        scannerRef.current.stop()
          .then(() => {
            onScanSuccessRef.current(decodedText);
          })
          .catch(err => {
            console.warn("QR Scanner stop failed after success, but proceeding.", err);
            onScanSuccessRef.current(decodedText); // Still call success
          });
      }
    };
    
    const startScanner = async () => {
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          setInitError("No se encontró ninguna cámara. Verifique que el dispositivo tenga una cámara y que los permisos estén habilitados en el navegador.");
          return;
        }
        const rearCamera = cameras.find(camera => camera.label.toLowerCase().includes('back') || camera.label.toLowerCase().includes('trasera'));
        const cameraId = rearCamera ? rearCamera.id : cameras[0].id;
        
        await qrScanner.start(cameraId, config, scanSuccessWrapper, () => {});
      } catch (err: any) {
        let message = `Error al iniciar la cámara: ${err.message || err}`;
        if (err.name === 'NotAllowedError') {
            message = "Permiso de cámara denegado. Por favor, habilite el acceso a la cámara en la configuración de su navegador para este sitio.";
        }
        setInitError(message);
      }
    };
    
    startScanner();

    // Cleanup function for when the component unmounts
    return () => {
      if (scannerRef.current && scannerRef.current.getState() !== Html5QrcodeScannerState.NOT_STARTED) {
        // Don't await here, as cleanup must be synchronous
        scannerRef.current.stop().catch(err => {
          // This can happen if the component unmounts quickly, it's generally safe to ignore.
          console.warn("Error stopping scanner during component cleanup.", err);
        });
        scannerRef.current = null;
      }
    };
  }, []); // <-- Empty dependency array is crucial to run only once.

  const handleCloseScanner = () => {
    if (scannerRef.current && scannerRef.current.getState() !== Html5QrcodeScannerState.NOT_STARTED) {
      // Use .then() to chain async operations correctly
      scannerRef.current.stop()
        .then(() => {
          onCloseRef.current();
        })
        .catch(err => {
          console.warn("Error stopping scanner on manual close.", err);
          onCloseRef.current(); // Close modal even if stopping fails
        });
    } else {
        onCloseRef.current();
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div id={readerId} style={{ width: '100%', maxWidth: '500px', minHeight: '250px', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }} />
      {initError && (
        <div className="mt-4 p-3 bg-red-100 text-red-800 rounded-lg text-center w-full animate-fade-in">
          <i className="fa-solid fa-circle-xmark mr-2"></i>{initError}
        </div>
      )}
      {scanError && (
        <div className="mt-4 p-3 bg-red-100 text-red-800 rounded-lg text-center w-full animate-fade-in">
          <i className="fa-solid fa-circle-xmark mr-2"></i>{scanError}
        </div>
      )}
      <Button variant="secondary" onClick={handleCloseScanner} className="mt-4">
        Cerrar Escáner
      </Button>
    </div>
  );
};

export default QrScanner;
