import { Component, type ErrorInfo, type ReactNode } from "react";
import LoadError from "@/components/LoadError";

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Unhandled UI error:", error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <LoadError title="Algo deu errado nesta tela" description="Os dados já salvos não foram afetados. Recarregue a página para continuar." onRetry={() => window.location.reload()} />;
  }
}
