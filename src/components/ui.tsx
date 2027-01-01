import {
  useLayoutEffect,
  useId,
  useRef,
  type ReactNode,
  type ComponentProps,
} from "react";
import { X } from "lucide-react";
export function IconButton({
  label,
  children,
  ...props
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" className="icon" aria-label={label} {...props}>
      {children}
    </button>
  );
}
export function Button({ children, ...props }: ComponentProps<"button">) {
  return (
    <button type="button" className="action" {...props}>
      {children}
    </button>
  );
}
export function Drawer({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={close}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="panel">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId}>{title}</h2>
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function ErrorState() {
  return (
    <main className="p-10">
      <h1>We couldn’t open this page.</h1>
      <a className="underline" href="/">
        Return home
      </a>
    </main>
  );
}
