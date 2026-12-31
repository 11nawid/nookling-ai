import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

type Confirmation = {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'normal';
};

/** A themed, accessible confirmation inside the current Nookling window. */
function ConfirmationDialog({ request, onAnswer }: { request: Confirmation; onAnswer: (answer: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const messageId = useId();
  const danger = request.tone !== 'normal';

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    cancel.current?.focus();
    return () => { if (element.open) element.close(); };
  }, []);

  return <dialog ref={dialog} className="nookling-confirmation" aria-labelledby={titleId} aria-describedby={messageId}
    onCancel={event => { event.preventDefault(); onAnswer(false); }}
    onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onAnswer(false); } }}
    onClick={event => { if (event.target === event.currentTarget) onAnswer(false); }}>
    <div className="nookling-confirmation-content">
      <div className="nookling-confirmation-brand">
        <img src="/assets/brand/logo.svg" alt="Nookling AI" />
        <button type="button" aria-label="Close confirmation" onClick={() => onAnswer(false)}><X size={16}/></button>
      </div>
      <div className="nookling-confirmation-icon" data-danger={danger}>{danger ? <AlertTriangle size={23}/> : <RotateCcw size={23}/>}</div>
      <h2 id={titleId}>{request.title}</h2>
      <p id={messageId}>{request.message}</p>
      <div className="nookling-confirmation-actions">
        <button ref={cancel} type="button" className="nookling-confirm-cancel" onClick={() => onAnswer(false)}>Cancel</button>
        <button type="button" className="nookling-confirm-accept" data-danger={danger} onClick={() => onAnswer(true)}>{request.confirmLabel}</button>
      </div>
    </div>
  </dialog>;
}

/** Keeps confirmation state local to a settings panel; unmounting is cancellation. */
export function useNooklingConfirmation() {
  const [request, setRequest] = useState<Confirmation | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const confirm = useCallback((next: Confirmation) => new Promise<boolean>(resolve => {
    if (pending.current) { resolve(false); return; }
    pending.current = resolve;
    setRequest(next);
  }), []);
  const answer = useCallback((value: boolean) => {
    const resolve = pending.current;
    pending.current = null;
    setRequest(null);
    resolve?.(value);
  }, []);
  useEffect(() => () => {
    pending.current?.(false);
    pending.current = null;
  }, []);
  return { confirm, confirmation: request ? <ConfirmationDialog request={request} onAnswer={answer}/> : null };
}
