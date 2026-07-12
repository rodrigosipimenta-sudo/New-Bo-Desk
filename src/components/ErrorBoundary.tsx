import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error caught by ErrorBoundary:", error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.reload();
  };

  private handleClearCache = () => {
    if (confirm("Deseja realmente limpar os dados armazenados localmente? Isso pode remover preferências temporárias ou rascunhos não salvos.")) {
      localStorage.clear();
      sessionStorage.clear();
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center p-6 font-sans">
          <div className="max-w-2xl w-full bg-white rounded-xl shadow-lg border border-red-100 p-8 text-center">
            <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Ops! Algo deu errado</h1>
            <p className="text-gray-600 mb-6 max-w-md mx-auto">
              Ocorreu um erro inesperado ao renderizar esta seção. Não se preocupe, seus dados estão seguros no banco de dados.
            </p>

            {this.state.error && (
              <div className="bg-gray-50 border border-gray-100 rounded-lg p-4 text-left mb-6 max-h-48 overflow-auto">
                <p className="text-xs font-mono text-red-600 font-semibold mb-1">
                  {this.state.error.toString()}
                </p>
                {this.state.errorInfo && (
                  <pre className="text-[10px] font-mono text-gray-500 leading-relaxed whitespace-pre-wrap">
                    {this.state.errorInfo.componentStack}
                  </pre>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={this.handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-[#00AEEF] hover:bg-[#0094cc] text-white font-medium rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Recarregar Sistema
              </button>
              
              <button
                onClick={this.handleClearCache}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Limpar Cache e Recarregar
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100 text-xs text-gray-400">
              DESK ON CLICK &bull; Se o problema persistir, entre em contato com o suporte técnico.
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
