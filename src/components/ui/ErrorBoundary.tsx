import React, { Component, ErrorInfo, ReactNode } from "react";
import Button from "./Button";

interface ErrorBoundaryProps {
    children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleReset = () => {
    // Clear local storage to remove potentially corrupted data causing the crash
    localStorage.clear();
    // Hard reload the page
    window.location.href = window.location.origin;
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
          <div className="bg-white p-8 rounded-xl shadow-lg max-w-lg w-full text-center border-l-4 border-red-500">
            <div className="mb-4 text-red-500 text-5xl">
              <i className="fa-solid fa-bug"></i>
            </div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Algo salió mal</h1>
            <p className="text-gray-600 mb-6">
              La aplicación ha encontrado un error inesperado. Esto suele ocurrir cuando hay datos antiguos guardados que entran en conflicto con una nueva actualización.
            </p>
            
            <div className="bg-red-50 p-3 rounded text-left mb-6 overflow-auto max-h-32 text-xs font-mono text-red-800 border border-red-200">
                {this.state.error?.toString()}
            </div>

            <Button 
                onClick={this.handleReset} 
                className="w-full bg-red-600 hover:bg-red-700 text-white"
            >
              <i className="fa-solid fa-rotate-right mr-2"></i>
              Borrar datos y Recargar
            </Button>
            <p className="text-xs text-gray-400 mt-4">
                Esta acción borrará borradores locales pero no afectará la base de datos principal.
            </p>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default ErrorBoundary;