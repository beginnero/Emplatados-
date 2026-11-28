import { useState, useEffect, useCallback } from 'react';
import { Lock, Unlock, ShieldCheck, Delete, X, KeyRound } from 'lucide-react';
import { verifyPin, savePin, clearPin, isValidPinFormat } from '../utils/pinLock';

export type PinModalMode = 'unlock' | 'setup' | 'change' | 'disable';

interface PinModalProps {
  isOpen: boolean;
  mode: PinModalMode;
  actionDescription?: string;
  onClose: () => void;
  onSuccess: (mode: PinModalMode) => void;
}

type Step = 'verify_current' | 'enter_new' | 'confirm_new';

export default function PinModal({
  isOpen,
  mode,
  actionDescription,
  onClose,
  onSuccess,
}: PinModalProps) {
  const [step, setStep] = useState<Step>('verify_current');
  const [pin, setPin] = useState('');
  const [firstNewPin, setFirstNewPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setFirstNewPin('');
    setError(null);
    setIsProcessing(false);
    if (mode === 'setup') {
      setStep('enter_new');
    } else {
      setStep('verify_current');
    }
  }, [isOpen, mode]);

  const handleDigit = useCallback((digit: string) => {
    setError(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setError(null);
    setPin('');
  }, []);

  const handleSubmit = useCallback(async () => {
    if (isProcessing) return;
    if (!isValidPinFormat(pin)) {
      setError('Introduce entre 4 y 6 dígitos.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      if (step === 'verify_current') {
        const ok = await verifyPin(pin);
        if (!ok) {
          setError('PIN incorrecto. Inténtalo de nuevo.');
          setPin('');
          setIsProcessing(false);
          return;
        }

        if (mode === 'unlock') {
          onSuccess('unlock');
          return;
        }

        if (mode === 'disable') {
          clearPin();
          onSuccess('disable');
          return;
        }

        if (mode === 'change') {
          setPin('');
          setStep('enter_new');
          setIsProcessing(false);
          return;
        }
      } else if (step === 'enter_new') {
        setFirstNewPin(pin);
        setPin('');
        setStep('confirm_new');
        setIsProcessing(false);
        return;
      } else if (step === 'confirm_new') {
        if (pin !== firstNewPin) {
          setError('Los dos PIN no coinciden. Vuelve a introducir el nuevo PIN.');
          setPin('');
          setFirstNewPin('');
          setStep('enter_new');
          setIsProcessing(false);
          return;
        }
        await savePin(pin);
        onSuccess(mode);
        return;
      }
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, pin, step, mode, firstNewPin, onSuccess]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (/^\d$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, handleDigit, handleBackspace, handleSubmit]);

  if (!isOpen) return null;

  const getHeaderInfo = () => {
    if (mode === 'unlock') {
      return {
        title: 'Desbloquear edición',
        subtitle: actionDescription || 'Introduce el PIN de cocina para editar o modificar platos.',
        icon: <Lock className="h-4.5 w-4.5" />,
      };
    }
    if (mode === 'disable') {
      return {
        title: 'Quitar protección PIN',
        subtitle: 'Introduce el PIN actual para desactivar el bloqueo de edición.',
        icon: <Unlock className="h-4.5 w-4.5" />,
      };
    }
    if (mode === 'change') {
      if (step === 'verify_current') {
        return {
          title: 'Cambiar PIN',
          subtitle: 'Primero introduce tu PIN actual.',
          icon: <KeyRound className="h-4.5 w-4.5" />,
        };
      }
      if (step === 'enter_new') {
        return {
          title: 'Nuevo PIN',
          subtitle: 'Elige un nuevo PIN de 4 a 6 dígitos.',
          icon: <ShieldCheck className="h-4.5 w-4.5" />,
        };
      }
      return {
        title: 'Confirmar nuevo PIN',
        subtitle: 'Repite el nuevo PIN para guardarlo.',
        icon: <ShieldCheck className="h-4.5 w-4.5" />,
      };
    }
    // setup
    if (step === 'enter_new') {
      return {
        title: 'Proteger edición con PIN',
        subtitle: 'Crea un PIN de 4 a 6 dígitos para evitar ediciones accidentales en cocina.',
        icon: <ShieldCheck className="h-4.5 w-4.5" />,
      };
    }
    return {
      title: 'Confirmar PIN',
      subtitle: 'Introduce de nuevo el PIN para activarlo.',
      icon: <ShieldCheck className="h-4.5 w-4.5" />,
    };
  };

  const info = getHeaderInfo();
  const submitLabel =
    step === 'verify_current'
      ? mode === 'disable'
        ? 'Quitar PIN'
        : mode === 'change'
          ? 'Continuar'
          : 'Desbloquear'
      : step === 'enter_new'
        ? 'Siguiente'
        : 'Guardar PIN';

  return (
    <div
      id="pin-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="pin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-modal-title"
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#242422] border-t sm:border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden"
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-black/15 dark:bg-white/20 sm:hidden" />

        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-black/8 dark:border-white/8">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1a1a18]/8 dark:bg-white/10 text-[#1a1a18] dark:text-[#f0efe8]">
              {info.icon}
            </div>
            <div>
              <h2
                id="pin-modal-title"
                className="text-base font-bold text-[#1a1a18] dark:text-[#f0efe8]"
              >
                {info.title}
              </h2>
              <p className="mt-0.5 text-xs text-[#6c6c66] dark:text-[#9a9991] leading-snug">
                {info.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* PIN dots indicator (4 required + up to 6 max) */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center justify-center gap-2.5 py-2" aria-label={`Dígitos introducidos: ${pin.length}`}>
              {Array.from({ length: 6 }).map((_, idx) => {
                const isFilled = idx < pin.length;
                const isOptionalEmpty = idx >= 4 && !isFilled;
                return (
                  <div
                    key={idx}
                    className={`flex h-10 w-9 items-center justify-center rounded-xl border transition-all ${
                      isFilled
                        ? 'border-[#2a8549] dark:border-[#4cc376] bg-[#2a8549]/10 dark:bg-[#4cc376]/15'
                        : isOptionalEmpty
                          ? 'border-dashed border-black/12 dark:border-white/12 bg-transparent opacity-55'
                          : 'border-black/15 dark:border-white/15 bg-[#f5f4f0] dark:bg-[#1a1a18]'
                    }`}
                  >
                    {isFilled && (
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1a1a18] dark:bg-[#f0efe8]" />
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6c6c66] dark:text-[#9a9991] tabular-nums">
              {pin.length} / 4–6 dígitos
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-center text-xs font-medium text-[#b91c1c] dark:text-red-300"
            >
              {error}
            </p>
          )}

          {/* Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="min-h-[52px] rounded-xl border border-black/8 dark:border-white/8 bg-[#f5f4f0] dark:bg-[#1a1a18] text-lg font-semibold text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/6 dark:hover:bg-white/8 active:scale-[0.98] transition-all tabular-nums cursor-pointer"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="min-h-[52px] rounded-xl border border-black/8 dark:border-white/8 bg-white dark:bg-[#1e1e1c] text-xs font-semibold text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
            >
              Limpiar
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="min-h-[52px] rounded-xl border border-black/8 dark:border-white/8 bg-[#f5f4f0] dark:bg-[#1a1a18] text-lg font-semibold text-[#1a1a18] dark:text-[#f0efe8] hover:bg-black/6 dark:hover:bg-white/8 active:scale-[0.98] transition-all tabular-nums cursor-pointer"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Borrar último dígito"
              className="min-h-[52px] rounded-xl border border-black/8 dark:border-white/8 bg-white dark:bg-[#1e1e1c] flex items-center justify-center text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[46px] rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-[#6c6c66] dark:text-[#9a9991] hover:bg-black/4 dark:hover:bg-white/5 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              id="btn-pin-submit"
              type="button"
              disabled={pin.length < 4 || isProcessing}
              onClick={() => void handleSubmit()}
              className={`flex-1 min-h-[46px] rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                mode === 'disable'
                  ? 'bg-[#b91c1c] text-white'
                  : 'bg-[#1a1a18] dark:bg-[#f0efe8] text-white dark:text-[#1a1a18]'
              }`}
            >
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
