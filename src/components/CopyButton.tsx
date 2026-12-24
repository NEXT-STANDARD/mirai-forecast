import React, { useEffect, useState } from 'react';

interface CopyButtonProps {
  text: string;
  children: React.ReactNode;
  className?: string;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ text, children, className = 'pill line' }) => {
  const [result, setResult] = useState('');

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(''), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('コピーしました');
    } catch {
      setResult('コピーできませんでした');
    }
  };

  return <button type="button" className={className} aria-live="polite" onClick={copy}>{result || children}</button>;
};
