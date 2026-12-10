import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level error boundary so unexpected render errors show a clean
 * monochrome recovery view instead of an empty black screen.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled render error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let lang: 'de' | 'en' | 'ru' = 'de';
    try {
      const saved = localStorage.getItem('graphrs_lang');
      if (saved === 'en' || saved === 'ru' || saved === 'de') {
        lang = saved;
      }
    } catch {
      // ignore storage errors
    }

    const title =
      lang === 'en'
        ? 'Something went wrong'
        : lang === 'ru'
        ? 'Что-то пошло не так'
        : 'Etwas ist schiefgelaufen';
    const subtitle =
      lang === 'en'
        ? 'Please reload the app to continue.'
        : lang === 'ru'
        ? 'Пожалуйста, перезагрузите приложение.'
        : 'Bitte lade die App neu, um fortzufahren.';
    const reloadLabel =
      lang === 'en'
        ? 'Reload app'
        : lang === 'ru'
        ? 'Перезагрузить'
        : 'App neu laden';

    return (
      <div className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-6">
        <div className="w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center text-[#fafafa]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <line x1="12" x2="12" y1="9" y2="13" />
              <line x1="12" x2="12.01" y1="17" y2="17" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h1 className="text-[17px] font-bold tracking-tight text-[#fafafa]">{title}</h1>
            <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
          >
            {reloadLabel}
          </button>
        </div>
      </div>
    );
  }
}
