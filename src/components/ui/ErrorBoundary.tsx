import React from 'react';
import { ErrorState } from './ErrorState';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Lỗi không xác định',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <ErrorState
              type="generic"
              title="Ứng dụng gặp sự cố hiển thị"
              whatHappened={`Đã xảy ra lỗi giao diện (${this.state.errorMessage}).`}
              isSavedStatus="Dữ liệu sổ bộ của bạn vẫn được lưu an toàn trong bộ nhớ trình duyệt."
              actionNext="Bấm nút bên dưới để tải lại ứng dụng."
              onRetry={() => window.location.reload()}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
