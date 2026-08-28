import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Copy, Check, Terminal, BookOpen } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const handleCopyCode = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <div className={`text-slate-200 leading-relaxed font-sans ${className}`}>
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h1 className="text-lg sm:text-xl font-extrabold text-white mt-4 mb-2.5 pb-1.5 border-b border-white/10 flex items-center gap-2 tracking-tight">
              <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
              <span>{children}</span>
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-base sm:text-lg font-bold text-cyan-300 mt-4 mb-2 flex items-center gap-2">
              <span className="text-cyan-400">§</span>
              <span>{children}</span>
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm sm:text-base font-semibold text-slate-100 mt-3 mb-1.5">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-xs sm:text-sm font-semibold text-cyan-200 mt-2 mb-1">
              {children}
            </h4>
          ),
          p: ({ children }) => (
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed mb-3 last:mb-0">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-outside ml-5 space-y-1.5 text-xs sm:text-sm text-slate-200 mb-3">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-outside ml-5 space-y-1.5 text-xs sm:text-sm text-slate-200 mb-3">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-slate-200 leading-relaxed pl-1">
              {children}
            </li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-cyan-200">
              {children}
            </strong>
          ),
          em: ({ children }) => (
            <em className="text-slate-300 italic">
              {children}
            </em>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-cyan-400 bg-cyan-500/10 rounded-r-xl px-4 py-2.5 my-3 text-xs sm:text-sm text-cyan-100/90 italic shadow-inner">
              {children}
            </blockquote>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-3 border border-white/10 rounded-xl bg-slate-950/40">
              <table className="min-w-full text-xs text-left border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-800/80 text-cyan-300 border-b border-white/10">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2 font-semibold">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2 border-b border-white/5 text-slate-300">
              {children}
            </td>
          ),
          code: ({ className: codeClassName, children, ...props }) => {
            const match = /language-(\w+)/.exec(codeClassName || '');
            const rawCode = String(children).replace(/\n$/, '');
            const isMultiLine = rawCode.includes('\n') || Boolean(match);

            if (!isMultiLine) {
              return (
                <code
                  className="font-mono text-[12px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-white/10"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            const lang = match ? match[1] : 'code';
            const blockId = Math.abs(rawCode.length * 31 + rawCode.charCodeAt(0));

            return (
              <div className="my-3 rounded-2xl overflow-hidden border border-white/10 bg-slate-950 shadow-lg">
                {/* Code Block Title Bar */}
                <div className="px-4 py-1.5 bg-slate-900 border-b border-white/10 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center space-x-2 font-mono text-[11px]">
                    <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="uppercase text-slate-300 font-semibold">{lang}</span>
                  </div>
                  <button
                    onClick={() => handleCopyCode(rawCode, blockId)}
                    className="flex items-center space-x-1 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors text-[10px]"
                    title="Copy code"
                  >
                    {copiedIndex === blockId ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-slate-400" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                {/* Code Content */}
                <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed scrollbar-thin">
                  <code>{children}</code>
                </pre>
              </div>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
