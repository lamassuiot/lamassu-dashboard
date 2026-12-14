'use client';

import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'sileo';
import { getToastPosition, getToastTheme } from '@/lib/toast';

function useIsDark() {
  const [isDark, setIsDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );

  useEffect(() => {
    const el = document.documentElement;
    const observer = new MutationObserver(() => {
      setIsDark(el.classList.contains('dark'));
    });
    observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

interface ThemedToasterProps {
  position?: React.ComponentProps<typeof Toaster>['position'];
  offset?: React.ComponentProps<typeof Toaster>['offset'];
}

export function ThemedToaster({ position = 'top-right', offset }: ThemedToasterProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useIsDark();
  const configuredPosition = getToastPosition() ?? position;
  const theme = getToastTheme();

  useEffect(() => {
    const container = containerRef.current;
    function copyToast(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[data-sileo-button]')) return;

      const toast = target.closest('[data-sileo-toast]');
      if (!toast) return;

      const title = toast.querySelector('[data-sileo-header-inner][data-layer="current"] [data-sileo-title]')?.textContent;
      const description = toast.querySelector('[data-sileo-description]')?.cloneNode(true) as Element | undefined;
      description?.querySelector('[data-sileo-button]')?.remove();
      const text = [title, description?.textContent].map(part => part?.trim()).filter(Boolean).join(': ');

      if (text && navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => {});
      }
    }

    container?.addEventListener('click', copyToast);
    return () => container?.removeEventListener('click', copyToast);
  }, []);

  return (
    <div ref={containerRef}>
      <Toaster
        position={configuredPosition}
        offset={offset}
        theme={theme}
        options={{
          duration: 3000,
        }}
      />
    </div>
  );
}
